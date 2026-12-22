/**
 * Compact ISO/IEC 18004 QR Code Encoder (Byte Mode, Versions 1-10, ECC M/L).
 * Zero dependencies — works completely offline in browser & Node.js.
 * Exposes window.createQRCodeSVG(text, options) and module.exports for testing.
 */
(function (root) {
  'use strict';

  // GF(256) log / exp tables for primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  const EXP = new Array(512);
  const LOG = new Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const buf = data.concat(new Array(ecLen).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coef = buf[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return buf.slice(data.length);
  }

  // [version]: { ecPerBlock, blocks: [[count, dataCodewords], ...] }
  // ECC M table (format indicator 0b00) and ECC L table (format indicator 0b01)
  const VERSIONS_M = {
    1:  { ec: 10, b: [[1, 16]] },
    2:  { ec: 16, b: [[1, 28]] },
    3:  { ec: 26, b: [[1, 44]] },
    4:  { ec: 18, b: [[2, 32]] },
    5:  { ec: 24, b: [[2, 43]] },
    6:  { ec: 16, b: [[4, 27]] },
    7:  { ec: 18, b: [[4, 31]] },
    8:  { ec: 22, b: [[2, 38], [2, 39]] },
    9:  { ec: 22, b: [[3, 36], [2, 37]] },
    10: { ec: 26, b: [[4, 43], [1, 44]] },
  };

  const VERSIONS_L = {
    1:  { ec: 7,  b: [[1, 19]] },
    2:  { ec: 10, b: [[1, 34]] },
    3:  { ec: 15, b: [[1, 55]] },
    4:  { ec: 20, b: [[1, 80]] },
    5:  { ec: 26, b: [[1, 108]] },
    6:  { ec: 18, b: [[2, 68]] },
    7:  { ec: 20, b: [[2, 78]] },
    8:  { ec: 24, b: [[2, 97]] },
    9:  { ec: 30, b: [[2, 116]] },
    10: { ec: 18, b: [[2, 68], [2, 69]] },
  };

  const ALIGN = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50],
  };

  // Precomputed 18-bit version info for versions 7..10 (ISO/IEC 18004 Annex D)
  const VERSION_INFO = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3,
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return out;
  }

  function totalDataCodewords(spec) {
    return spec.b.reduce((acc, [count, cw]) => acc + count * cw, 0);
  }

  function selectVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const lenBits = v <= 9 ? 8 : 16;
      const cap = totalDataCodewords(VERSIONS_M[v]);
      if (Math.ceil((4 + lenBits + byteLen * 8) / 8) <= cap) {
        return { version: v, level: 'M', ecBits: 0b00, spec: VERSIONS_M[v] };
      }
    }
    for (let v = 1; v <= 10; v++) {
      const lenBits = v <= 9 ? 8 : 16;
      const cap = totalDataCodewords(VERSIONS_L[v]);
      if (Math.ceil((4 + lenBits + byteLen * 8) / 8) <= cap) {
        return { version: v, level: 'L', ecBits: 0b01, spec: VERSIONS_L[v] };
      }
    }
    throw new Error('URL is too long for QR versions 1-10 (max 271 bytes). Use a shortened URL.');
  }

  function encodeData(bytes, version, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    const lenBits = version <= 9 ? 8 : 16;
    pushBits(0b0100, 4); // Byte mode indicator
    pushBits(bytes.length, lenBits);
    bytes.forEach((b) => pushBits(b, 8));

    const capBits = totalDataCodewords(spec) * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }

    const padBytes = [0xec, 0x11];
    let p = 0;
    while (data.length < totalDataCodewords(spec)) {
      data.push(padBytes[p % 2]);
      p++;
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [count, cw] of spec.b) {
      for (let k = 0; k < count; k++) {
        const block = data.slice(offset, offset + cw);
        offset += cw;
        dataBlocks.push(block);
        ecBlocks.push(rsEncode(block, spec.ec));
      }
    }

    const interleaved = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const b of dataBlocks) if (i < b.length) interleaved.push(b[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (const b of ecBlocks) if (i < b.length) interleaved.push(b[i]);
    }

    const finalBits = [];
    for (const byte of interleaved) {
      for (let i = 7; i >= 0; i--) finalBits.push((byte >> i) & 1);
    }
    return finalBits;
  }

  function makeFormatBits(ecBits, mask) {
    const data = (ecBits << 3) | mask;
    let rem = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
  }

  function createBaseMatrix(version) {
    const size = 17 + version * 4;
    const m = Array.from({ length: size }, () => new Array(size).fill(null));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

    const setMod = (r, c, val, res = true) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      m[r][c] = val ? 1 : 0;
      if (res) reserved[r][c] = true;
    };

    const drawFinder = (tr, tc) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(tr + r, tc + c, inBox && (border || center), true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const pos = ALIGN[version];
    for (const r of pos) {
      for (const c of pos) {
        if (reserved[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(r + dr, c + dc, dark, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0;
      if (!reserved[6][i]) setMod(6, i, dark, true);
      if (!reserved[i][6]) setMod(i, 6, dark, true);
    }

    // Dark module
    setMod(4 * version + 9, 8, true, true);

    // Reserve format info areas
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!reserved[8][i]) setMod(8, i, false, true);
        if (!reserved[i][8]) setMod(i, 8, false, true);
      }
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, size - 1 - i, false, true);
      if (i < 7) setMod(size - 1 - i, 8, false, true);
    }

    // Version info for v >= 7
    if (version >= 7 && VERSION_INFO[version]) {
      const vinfo = VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const bit = ((vinfo >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit, true);
        setMod(b, a, bit, true);
      }
    }

    return { size, m, reserved };
  }

  function applyFormat(m, size, ecBits, mask) {
    const bits = makeFormatBits(ecBits, mask);
    const getBit = (i) => ((bits >> i) & 1);
    // Around top-left
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      m[coords1[i][0]][coords1[i][1]] = getBit(14 - i);
    }
    // Split top-right & bottom-left
    for (let i = 0; i < 8; i++) {
      m[8][size - 1 - i] = getBit(i);
    }
    for (let i = 0; i < 7; i++) {
      m[size - 1 - i][8] = getBit(14 - i);
    }
  }

  const maskFn = (mask, r, c) => {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  };

  function calcPenalty(m, size) {
    let score = 0;
    // Rule 1: consecutive modules in rows/cols
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (m[r][c] === m[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (m[r][c] === m[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (m[r][c] === 1) dark++;
    const pct = (dark * 100) / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encodeQRMatrix(text) {
    const bytes = utf8Bytes(String(text));
    const { version, level, ecBits, spec } = selectVersion(bytes.length);
    const bits = encodeData(bytes, version, spec);
    const base = createBaseMatrix(version);
    const size = base.size;

    let bestMatrix = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const m = base.m.map((row) => row.slice());
      let bitIdx = 0;
      let upward = true;

      for (let col = size - 1; col >= 1; col -= 2) {
        if (col === 6) col = 5;
        for (let step = 0; step < size; step++) {
          const r = upward ? size - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (base.reserved[r][c]) continue;
            const rawBit = bitIdx < bits.length ? bits[bitIdx++] : 0;
            m[r][c] = rawBit ^ (maskFn(mask, r, c) ? 1 : 0);
          }
        }
        upward = !upward;
      }

      applyFormat(m, size, ecBits, mask);
      const score = calcPenalty(m, size);
      if (score < bestScore) {
        bestScore = score;
        bestMatrix = m;
      }
    }

    return { matrix: bestMatrix, size, version, level };
  }

  function createQRCodeSVG(text, opts) {
    const options = opts || {};
    const margin = options.margin !== undefined ? options.margin : 4;
    const dark = options.dark || '#0f172a';
    const light = options.light || '#ffffff';
    const { matrix, size, version, level } = encodeQRMatrix(text);
    const total = size + margin * 2;
    let path = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] === 1) {
          path += `M${c + margin},${r + margin}h1v1h-1z`;
        }
      }
    }
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${total}" height="${total}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`,
      version,
      level,
      size,
    };
  }

  const api = { encodeQRMatrix, createQRCodeSVG };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.GymQR = api;
})(typeof window !== 'undefined' ? window : globalThis);
