(() => {
  'use strict';

  const STORAGE_KEYS = {
    API_URL: 'gym_dash_api_url',
    API_TOKEN: 'gym_dash_api_token',
    DEMO_DATA: 'gym_dash_demo_data_v1',
    THEME: 'gym_dash_theme',
  };

  let state = {
    mode: 'demo', // 'demo' | 'live'
    data: null,
    filter: 'all',
    search: '',
  };

  const $ = (id) => document.getElementById(id);

  function fmtDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(base, days) {
    const d = new Date(base.getTime());
    d.setDate(d.getDate() + days);
    return d;
  }

  function inr(num) {
    return `₹${Math.round(Number(num) || 0).toLocaleString('en-IN')}`;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg, isError = false) {
    const el = $('statusToast');
    el.textContent = msg;
    el.hidden = false;
    el.style.background = isError ? 'var(--danger-bg)' : 'var(--info-bg)';
    el.style.color = isError ? 'var(--danger-fg)' : 'var(--info-fg)';
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => { el.hidden = true; }, 4200);
  }

  function createDemoData() {
    const today = new Date();
    const plans = [
      { name: 'Monthly', durationDays: 30, fee: 1500, description: '1 Month Full Gym Access' },
      { name: 'Quarterly', durationDays: 90, fee: 4000, description: '3 Months Full Gym Access' },
      { name: 'Half-Yearly', durationDays: 180, fee: 7500, description: '6 Months Full Gym Access' },
      { name: 'Yearly', durationDays: 365, fee: 14000, description: '12 Months Full Gym Access' },
    ];

    const seedMembers = [
      { memberId: 'GYM-001', fullName: 'Aarav Sharma', whatsappNumber: '919876543210', plan: 'Monthly', startOffset: -27, paidAmount: 1500, consent: 'Yes', lastReminderSent: `${fmtDate(today)} 09:00`, notes: 'QR Form' },
      { memberId: 'GYM-002', fullName: 'Priya Verma', whatsappNumber: '919876543211', plan: 'Quarterly', startOffset: -87, paidAmount: 4000, consent: 'Yes', lastReminderSent: '', notes: 'QR Form' },
      { memberId: 'GYM-003', fullName: 'Rohan Patel', whatsappNumber: '919876543212', plan: 'Monthly', startOffset: -27, paidAmount: 1500, consent: 'No', lastReminderSent: '', notes: 'No reminder consent' },
      { memberId: 'GYM-004', fullName: 'Neha Singh', whatsappNumber: '919876543213', plan: 'Half-Yearly', startOffset: -40, paidAmount: 4000, consent: 'Yes', lastReminderSent: '', notes: 'Partial paid (UPI)' },
      { memberId: 'GYM-005', fullName: 'Kabir Mehta', whatsappNumber: '919876543214', plan: 'Monthly', startOffset: -35, paidAmount: 0, consent: 'Yes', lastReminderSent: `${fmtDate(addDays(today, -8))} 09:00`, notes: 'Fee pending at reception' },
      { memberId: 'GYM-006', fullName: 'Ananya Gupta', whatsappNumber: '919876543215', plan: 'Yearly', startOffset: -18, paidAmount: 14000, consent: 'Yes', lastReminderSent: '', notes: 'Annual card member' },
      { memberId: 'GYM-007', fullName: 'Vikram Joshi', whatsappNumber: '919876543216', plan: 'Quarterly', startOffset: -12, paidAmount: 2500, consent: 'Yes', lastReminderSent: '', notes: '₹1,500 balance pending' },
      { memberId: 'GYM-008', fullName: 'Simran Kaur', whatsappNumber: '919876543217', plan: 'Monthly', startOffset: -29, paidAmount: 1500, consent: 'Yes', lastReminderSent: `${fmtDate(addDays(today, -2))} 09:00`, notes: 'Expiring tomorrow' },
    ];

    const members = seedMembers.map((m) => computeMemberFields({
      ...m,
      joinedAt: `${fmtDate(addDays(today, m.startOffset))} 10:15`,
      startDate: fmtDate(addDays(today, m.startOffset)),
    }, plans));

    const payments = [
      { paymentId: 'PAY-0006', paymentDate: `${fmtDate(addDays(today, -12))} 18:10`, memberId: 'GYM-007', memberName: 'Vikram Joshi', plan: 'Quarterly', amount: 2500, mode: 'UPI', status: 'Partial', notes: 'Advance paid' },
      { paymentId: 'PAY-0005', paymentDate: `${fmtDate(addDays(today, -18))} 08:40`, memberId: 'GYM-006', memberName: 'Ananya Gupta', plan: 'Yearly', amount: 14000, mode: 'Card', status: 'Paid', notes: 'Full annual plan' },
      { paymentId: 'PAY-0004', paymentDate: `${fmtDate(addDays(today, -27))} 19:22`, memberId: 'GYM-003', memberName: 'Rohan Patel', plan: 'Monthly', amount: 1500, mode: 'Cash', status: 'Paid', notes: 'Paid at desk' },
      { paymentId: 'PAY-0003', paymentDate: `${fmtDate(addDays(today, -27))} 09:05`, memberId: 'GYM-001', memberName: 'Aarav Sharma', plan: 'Monthly', amount: 1500, mode: 'UPI', status: 'Paid', notes: 'QR Form' },
      { paymentId: 'PAY-0002', paymentDate: `${fmtDate(addDays(today, -40))} 11:30`, memberId: 'GYM-004', memberName: 'Neha Singh', plan: 'Half-Yearly', amount: 4000, mode: 'UPI', status: 'Partial', notes: 'First installment' },
      { paymentId: 'PAY-0001', paymentDate: `${fmtDate(addDays(today, -87))} 07:50`, memberId: 'GYM-002', memberName: 'Priya Verma', plan: 'Quarterly', amount: 4000, mode: 'UPI', status: 'Paid', notes: 'QR Form' },
    ];

    const reminderLogs = [
      { timestamp: `${fmtDate(today)} 09:00:12`, memberId: 'GYM-001', memberName: 'Aarav Sharma', whatsappNumber: '919876543210', plan: 'Monthly', expiryDate: fmtDate(addDays(today, 3)), status: 'SENT', detail: 'wamid.HBgMOTE5ODc2NTQzMjEwFQIAERgSM...', channel: 'WhatsApp Cloud API' },
      { timestamp: `${fmtDate(addDays(today, -2))} 09:00:08`, memberId: 'GYM-008', memberName: 'Simran Kaur', whatsappNumber: '919876543217', plan: 'Monthly', expiryDate: fmtDate(addDays(today, 1)), status: 'SENT', detail: 'wamid.HBgMOTE5ODc2NTQzMjE3FQIAERgSN...', channel: 'WhatsApp Cloud API' },
      { timestamp: `${fmtDate(addDays(today, -8))} 09:00:19`, memberId: 'GYM-005', memberName: 'Kabir Mehta', whatsappNumber: '919876543214', plan: 'Monthly', expiryDate: fmtDate(addDays(today, -5)), status: 'SENT', detail: 'wamid.HBgMOTE5ODc2NTQzMjE0FQIAERgSP...', channel: 'WhatsApp Cloud API' },
    ];

    return recalcStats({
      ok: true,
      generatedAt: `${fmtDate(today)} ${new Date().toTimeString().slice(0, 5)}`,
      config: { gymName: 'IronPulse Fitness Studio', currency: 'INR', reminderDays: 3, formUrl: '' },
      plans,
      members,
      payments,
      reminderLogs,
    });
  }

  function computeMemberFields(m, plans) {
    const planObj = plans.find((p) => p.name.toLowerCase() === String(m.plan).toLowerCase()) || plans[0];
    const start = new Date(`${m.startDate}T00:00:00`);
    const expiry = addDays(start, planObj.durationDays);
    const todayMid = new Date();
    todayMid.setHours(0, 0, 0, 0);
    const daysLeft = Math.round((expiry.getTime() - todayMid.getTime()) / 86400000);
    const planFee = planObj.fee;
    const paidAmount = Number(m.paidAmount) || 0;
    const balanceDue = Math.max(0, planFee - paidAmount);
    const feeStatus = paidAmount >= planFee ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending';
    const membershipStatus = daysLeft < 0 ? 'Expired' : daysLeft <= 3 ? 'Expiring Soon' : 'Active';
    const consent = String(m.reminderConsent || m.consent || 'No').toLowerCase().startsWith('yes') ? 'Yes' : 'No';
    const eligibleForReminder = consent === 'Yes' && daysLeft >= 0 && daysLeft <= 3 ? 'YES' : 'NO';

    return {
      memberId: m.memberId,
      joinedAt: m.joinedAt || `${fmtDate(new Date())} 10:00`,
      fullName: m.fullName,
      whatsappNumber: m.whatsappNumber,
      plan: planObj.name,
      startDate: m.startDate,
      expiryDate: fmtDate(expiry),
      daysLeft,
      planFee,
      paidAmount,
      feeStatus,
      balanceDue,
      membershipStatus,
      reminderConsent: consent,
      eligibleForReminder,
      lastReminderSent: m.lastReminderSent || '',
      notes: m.notes || '',
    };
  }

  function recalcStats(payload) {
    const { members, payments, reminderLogs } = payload;
    payload.stats = {
      totalMembers: members.length,
      activeMembers: members.filter((m) => m.membershipStatus === 'Active' || m.membershipStatus === 'Expiring Soon').length,
      expiringSoon: members.filter((m) => m.membershipStatus === 'Expiring Soon').length,
      expiredMembers: members.filter((m) => m.membershipStatus === 'Expired').length,
      pendingFeesCount: members.filter((m) => m.balanceDue > 0).length,
      pendingFeesAmount: members.reduce((s, m) => s + m.balanceDue, 0),
      totalRevenue: payments.reduce((s, p) => s + (Number(p.amount) || 0), 0),
      optedInMembers: members.filter((m) => m.reminderConsent.toLowerCase() === 'yes').length,
      remindersSent: reminderLogs.filter((l) => String(l.status).toUpperCase() === 'SENT').length,
    };
    return payload;
  }

  function loadDemoData() {
    state.mode = 'demo';
    const saved = localStorage.getItem(STORAGE_KEYS.DEMO_DATA);
    if (saved) {
      try {
        state.data = recalcStats(JSON.parse(saved));
        renderAll();
        return;
      } catch (_) {}
    }
    state.data = createDemoData();
    localStorage.setItem(STORAGE_KEYS.DEMO_DATA, JSON.stringify(state.data));
    renderAll();
  }

  function saveDemoData() {
    recalcStats(state.data);
    localStorage.setItem(STORAGE_KEYS.DEMO_DATA, JSON.stringify(state.data));
  }

  async function fetchLiveData() {
    const url = localStorage.getItem(STORAGE_KEYS.API_URL);
    const token = localStorage.getItem(STORAGE_KEYS.API_TOKEN) || '';
    if (!url) {
      loadDemoData();
      return;
    }

    try {
      const target = token ? `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}` : url;
      const resp = await fetch(target, { cache: 'no-store' });
      const json = await resp.json();
      if (!json.ok) throw new Error(json.error || 'Failed to load sheet data');
      state.mode = 'live';
      state.data = json;
      renderAll();
      showToast('Live Google Sheet synced successfully!');
    } catch (err) {
      showToast(`Live sync failed (${err.message}). Showing Demo Mode.`, true);
      loadDemoData();
    }
  }

  async function postLiveAction(payload) {
    const url = localStorage.getItem(STORAGE_KEYS.API_URL);
    const token = localStorage.getItem(STORAGE_KEYS.API_TOKEN) || '';
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids CORS preflight with Apps Script
      body: JSON.stringify({ ...payload, token }),
    });
    const json = await resp.json();
    if (!json.ok) throw new Error(json.error || 'Update failed');
    state.data = json.data;
    renderAll();
  }

  /* ===================== RENDERING ===================== */

  function renderAll() {
    const { config, stats, members, payments, reminderLogs, plans } = state.data;
    $('gymNameHeading').textContent = config.gymName || 'Gym Dashboard';
    document.querySelector('.brand-mark').textContent = (config.gymName || 'GYM')
      .split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

    const badge = $('modeBadge');
    if (state.mode === 'live') {
      badge.textContent = 'Live Google Sheet';
      badge.className = 'pill pill-live';
      $('lastSynced').textContent = `Synced ${state.data.generatedAt || 'now'}`;
    } else {
      badge.textContent = 'Demo Mode';
      badge.className = 'pill pill-demo';
      $('lastSynced').textContent = 'Connect Sheet to go live';
    }

    // KPIs
    const kpis = [
      { label: 'Active Members', value: stats.activeMembers, sub: `${stats.totalMembers} total registered`, cls: 'kpi-ok' },
      { label: 'Expiring in 3 Days', value: stats.expiringSoon, sub: 'Renewal queue active', cls: 'kpi-warn' },
      { label: 'Pending Fees', value: inr(stats.pendingFeesAmount), sub: `${stats.pendingFeesCount} members pending`, cls: 'kpi-danger' },
      { label: 'Total Collected', value: inr(stats.totalRevenue), sub: `${payments.length} payments logged`, cls: 'kpi-ok' },
      { label: 'WhatsApp Opted-In', value: stats.optedInMembers, sub: `${stats.remindersSent} reminders sent`, cls: 'kpi-info' },
      { label: 'Expired Members', value: stats.expiredMembers, sub: 'Follow up for win-back', cls: 'kpi-danger' },
    ];
    $('kpiGrid').innerHTML = kpis.map((k) => `
      <div class="kpi-card ${k.cls}">
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-value">${esc(k.value)}</div>
        <div class="kpi-sub">${esc(k.sub)}</div>
      </div>
    `).join('');

    // Plan dropdowns
    const planOptions = plans.map((p) => `<option value="${esc(p.name)}" data-fee="${p.fee}">${esc(p.name)} (${inr(p.fee)} / ${p.durationDays}d)</option>`).join('');
    $('newPlan').innerHTML = planOptions;
    $('renewPlan').innerHTML = planOptions;

    renderOverviewTables(members, plans);
    renderMembersTable(members);
    renderPaymentsTable(payments);
    renderRemindersTable(reminderLogs);
  }

  function statusPill(status) {
    if (status === 'Active' || status === 'Paid' || status === 'SENT') return `<span class="pill pill-ok">${esc(status)}</span>`;
    if (status === 'Expiring Soon' || status === 'Partial') return `<span class="pill pill-warn">${esc(status)}</span>`;
    return `<span class="pill pill-danger">${esc(status)}</span>`;
  }

  function renderOverviewTables(members, plans) {
    const expiring = members.filter((m) => m.daysLeft >= 0 && m.daysLeft <= 3).sort((a, b) => a.daysLeft - b.daysLeft);
    $('expiringCountBadge').textContent = expiring.length;
    $('expiringTableBody').innerHTML = expiring.length
      ? expiring.map((m) => `
        <tr>
          <td><span class="cell-primary">${esc(m.fullName)}</span><span class="cell-sub">${esc(m.memberId)} • ${esc(m.whatsappNumber)}</span></td>
          <td>${esc(m.plan)}</td>
          <td><span class="cell-primary">${esc(m.expiryDate)}</span><span class="cell-sub">${m.daysLeft === 0 ? 'Today' : `${m.daysLeft}d left`}</span></td>
          <td><span class="pill ${m.reminderConsent === 'Yes' ? 'pill-info' : 'pill-muted'}">${m.reminderConsent === 'Yes' ? 'Opted-In' : 'No Consent'}</span></td>
          <td><button class="btn btn-secondary btn-sm" type="button" data-action="renew" data-id="${esc(m.memberId)}">Renew</button></td>
        </tr>
      `).join('')
      : `<tr><td colspan="5" class="empty-cell">No memberships expiring in the next 3 days.</td></tr>`;

    const pending = members.filter((m) => m.balanceDue > 0).sort((a, b) => b.balanceDue - a.balanceDue);
    $('pendingCountBadge').textContent = pending.length;
    $('pendingTableBody').innerHTML = pending.length
      ? pending.map((m) => `
        <tr>
          <td><span class="cell-primary">${esc(m.fullName)}</span><span class="cell-sub">${esc(m.memberId)} • ${esc(m.whatsappNumber)}</span></td>
          <td>${esc(m.plan)}</td>
          <td>${inr(m.planFee)} <span class="cell-sub">Paid ${inr(m.paidAmount)}</span></td>
          <td><strong style="color:var(--danger-fg)">${inr(m.balanceDue)}</strong></td>
          <td><button class="btn btn-primary btn-sm" type="button" data-action="pay" data-id="${esc(m.memberId)}">Mark Paid</button></td>
        </tr>
      `).join('')
      : `<tr><td colspan="5" class="empty-cell">All fees are fully collected!</td></tr>`;

    // Plan Distribution bars
    const total = Math.max(1, members.length);
    $('planChart').innerHTML = plans.map((p) => {
      const count = members.filter((m) => m.plan === p.name).length;
      const pct = Math.round((count / total) * 100);
      return `
        <div class="bar-row">
          <div class="bar-meta"><span><strong>${esc(p.name)}</strong> (${inr(p.fee)})</span><span>${count} members (${pct}%)</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');

    // Collection & Health bars
    const totalBilled = Math.max(1, members.reduce((s, m) => s + m.planFee, 0));
    const collected = members.reduce((s, m) => s + m.paidAmount, 0);
    const colPct = Math.min(100, Math.round((collected / totalBilled) * 100));
    const activePct = Math.round((state.data.stats.activeMembers / total) * 100);
    const optPct = Math.round((state.data.stats.optedInMembers / total) * 100);
    const expPct = Math.round((state.data.stats.expiredMembers / total) * 100);

    $('healthChart').innerHTML = [
      { label: 'Fee Collection Rate', right: `${inr(collected)} / ${inr(totalBilled)} (${colPct}%)`, pct: colPct, cls: 'bar-fill-ok' },
      { label: 'Active Members', right: `${state.data.stats.activeMembers} (${activePct}%)`, pct: activePct, cls: 'bar-fill-ok' },
      { label: 'WhatsApp Opt-In Consent', right: `${state.data.stats.optedInMembers} (${optPct}%)`, pct: optPct, cls: 'bar-fill-info' },
      { label: 'Expired Members', right: `${state.data.stats.expiredMembers} (${expPct}%)`, pct: expPct, cls: 'bar-fill-danger' },
    ].map((b) => `
      <div class="bar-row">
        <div class="bar-meta"><span><strong>${esc(b.label)}</strong></span><span>${esc(b.right)}</span></div>
        <div class="bar-track"><div class="bar-fill ${b.cls}" style="width:${b.pct}%"></div></div>
      </div>
    `).join('');
  }

  function getFilteredMembers() {
    const q = state.search.trim().toLowerCase();
    return state.data.members.filter((m) => {
      if (state.filter === 'active' && m.membershipStatus !== 'Active' && m.membershipStatus !== 'Expiring Soon') return false;
      if (state.filter === 'expiring' && m.membershipStatus !== 'Expiring Soon') return false;
      if (state.filter === 'expired' && m.membershipStatus !== 'Expired') return false;
      if (state.filter === 'pending' && m.balanceDue <= 0) return false;
      if (state.filter === 'opted' && m.reminderConsent !== 'Yes') return false;
      if (q) {
        const hay = `${m.memberId} ${m.fullName} ${m.whatsappNumber} ${m.plan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderMembersTable() {
    const rows = getFilteredMembers();
    $('membersTableBody').innerHTML = rows.length
      ? rows.map((m) => `
        <tr>
          <td><strong>${esc(m.memberId)}</strong></td>
          <td><span class="cell-primary">${esc(m.fullName)}</span><span class="cell-sub">${esc(m.whatsappNumber)}</span></td>
          <td>${esc(m.plan)}<span class="cell-sub">${inr(m.planFee)}</span></td>
          <td>${esc(m.startDate)} → ${esc(m.expiryDate)}</td>
          <td>${m.daysLeft < 0 ? `<span style="color:var(--danger-fg)">${m.daysLeft}d</span>` : `${m.daysLeft}d`}</td>
          <td>${statusPill(m.feeStatus)} ${m.balanceDue > 0 ? `<span class="cell-sub">Due ${inr(m.balanceDue)}</span>` : ''}</td>
          <td>${statusPill(m.membershipStatus)}</td>
          <td>
            <button class="chip ${m.reminderConsent === 'Yes' ? 'active' : ''}" type="button" data-action="consent" data-id="${esc(m.memberId)}">
              ${esc(m.reminderConsent)}
            </button>
          </td>
          <td>
            <div class="row-actions">
              ${m.balanceDue > 0 ? `<button class="btn btn-primary btn-sm" type="button" data-action="pay" data-id="${esc(m.memberId)}">Pay</button>` : ''}
              <button class="btn btn-secondary btn-sm" type="button" data-action="renew" data-id="${esc(m.memberId)}">Renew</button>
            </div>
          </td>
        </tr>
      `).join('')
      : `<tr><td colspan="9" class="empty-cell">No matching members found.</td></tr>`;
  }

  function renderPaymentsTable(payments) {
    const byMode = {};
    payments.forEach((p) => {
      byMode[p.mode] = (byMode[p.mode] || 0) + (Number(p.amount) || 0);
    });
    $('paymentModeSummary').innerHTML = Object.entries(byMode)
      .map(([mode, amt]) => `<span class="pill pill-info">${esc(mode)}: ${inr(amt)}</span>`)
      .join('');

    $('paymentsTableBody').innerHTML = payments.length
      ? payments.map((p) => `
        <tr>
          <td><strong>${esc(p.paymentId)}</strong></td>
          <td>${esc(p.paymentDate)}</td>
          <td><span class="cell-primary">${esc(p.memberName)}</span><span class="cell-sub">${esc(p.memberId)}</span></td>
          <td>${esc(p.plan)}</td>
          <td><strong>${inr(p.amount)}</strong></td>
          <td>${esc(p.mode)}</td>
          <td>${statusPill(p.status)}</td>
          <td>${esc(p.notes)}</td>
        </tr>
      `).join('')
      : `<tr><td colspan="8" class="empty-cell">No payments recorded yet.</td></tr>`;
  }

  function renderRemindersTable(logs) {
    const sentCount = logs.filter((l) => String(l.status).toUpperCase() === 'SENT').length;
    $('remindersTotalBadge').textContent = `${sentCount} sent`;
    $('remindersTableBody').innerHTML = logs.length
      ? logs.map((l) => `
        <tr>
          <td>${esc(l.timestamp)}</td>
          <td><span class="cell-primary">${esc(l.memberName)}</span><span class="cell-sub">${esc(l.memberId)}</span></td>
          <td>${esc(l.whatsappNumber)}</td>
          <td>${esc(l.plan)}</td>
          <td>${esc(l.expiryDate)}</td>
          <td>${statusPill(l.status)}</td>
          <td><span class="cell-sub" style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(l.detail)}</span></td>
        </tr>
      `).join('')
      : `<tr><td colspan="7" class="empty-cell">No reminders logged yet. Run your n8n workflow to populate this log.</td></tr>`;
  }

  /* ===================== ACTIONS & EVENTS ===================== */

  function openModal(id) {
    const dlg = $(id);
    if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
  }

  function closeModal(id) {
    const dlg = $(id);
    if (dlg && dlg.open) dlg.close();
  }

  // Light-dismiss dialogs when clicking backdrop
  document.querySelectorAll('dialog.modal').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });

  // Tabs
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = true; });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      $(`tab-${tab.dataset.tab}`).hidden = false;
    });
  });

  // Search & Filters
  $('memberSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderMembersTable();
  });

  $('memberFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    document.querySelectorAll('#memberFilters .chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    state.filter = btn.dataset.filter;
    renderMembersTable();
  });

  // Theme toggle
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }
  const initialTheme = localStorage.getItem(STORAGE_KEYS.THEME)
    || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  applyTheme(initialTheme);
  $('themeToggle').addEventListener('click', () => {
    applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // Connect Sheet modal
  $('connectBtn').addEventListener('click', () => {
    $('apiUrlInput').value = localStorage.getItem(STORAGE_KEYS.API_URL) || '';
    $('apiTokenInput').value = localStorage.getItem(STORAGE_KEYS.API_TOKEN) || '';
    openModal('connectDialog');
  });

  $('connectForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = $('apiUrlInput').value.trim();
    const token = $('apiTokenInput').value.trim();
    if (!url) {
      showToast('Please paste a valid Apps Script Web App URL.', true);
      return;
    }
    localStorage.setItem(STORAGE_KEYS.API_URL, url);
    localStorage.setItem(STORAGE_KEYS.API_TOKEN, token);
    closeModal('connectDialog');
    await fetchLiveData();
  });

  $('disconnectBtn').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.API_URL);
    localStorage.removeItem(STORAGE_KEYS.API_TOKEN);
    closeModal('connectDialog');
    loadDemoData();
    showToast('Switched to Demo Mode.');
  });

  $('resetDemoBtn').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.DEMO_DATA);
    closeModal('connectDialog');
    loadDemoData();
    showToast('Demo data reset!');
  });

  $('refreshBtn').addEventListener('click', () => {
    if (localStorage.getItem(STORAGE_KEYS.API_URL)) fetchLiveData();
    else { loadDemoData(); showToast('Demo view refreshed.'); }
  });

  // Add Member
  $('addMemberBtn').addEventListener('click', () => {
    $('newStartDate').value = fmtDate(new Date());
    const sel = $('newPlan');
    const fee = sel.options[sel.selectedIndex]?.dataset?.fee || 1500;
    $('newPaidAmount').value = fee;
    openModal('addMemberDialog');
  });

  $('newPlan').addEventListener('change', (e) => {
    const fee = e.target.options[e.target.selectedIndex]?.dataset?.fee;
    if (fee) $('newPaidAmount').value = fee;
  });

  $('addMemberForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'addMember',
      fullName: $('newFullName').value.trim(),
      whatsappNumber: $('newPhone').value.trim(),
      plan: $('newPlan').value,
      startDate: $('newStartDate').value,
      paidAmount: Number($('newPaidAmount').value) || 0,
      paymentMode: $('newMode').value,
      consent: $('newConsent').checked ? 'Yes' : 'No',
      notes: $('newNotes').value.trim() || 'Added via Owner Dashboard',
    };
    try {
      if (state.mode === 'live') {
        await postLiveAction(payload);
      } else {
        const nextNum = state.data.members.length + 1;
        const memberId = `GYM-${String(nextNum).padStart(3, '0')}`;
        const phone = payload.whatsappNumber.replace(/[^0-9]/g, '');
        const normPhone = phone.length === 10 ? `91${phone}` : phone;
        const member = computeMemberFields({ ...payload, memberId, whatsappNumber: normPhone }, state.data.plans);
        state.data.members.unshift(member);
        if (payload.paidAmount > 0) {
          state.data.payments.unshift({
            paymentId: `PAY-${String(state.data.payments.length + 1).padStart(4, '0')}`,
            paymentDate: `${fmtDate(new Date())} ${new Date().toTimeString().slice(0, 5)}`,
            memberId,
            memberName: member.fullName,
            plan: member.plan,
            amount: payload.paidAmount,
            mode: payload.paymentMode,
            status: member.feeStatus,
            notes: payload.notes,
          });
        }
        saveDemoData();
        renderAll();
      }
      e.target.reset();
      closeModal('addMemberDialog');
      showToast(`Member ${payload.fullName} added!`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Delegated Row Actions (Pay / Renew / Consent)
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const memberId = btn.dataset.id;
    const member = state.data.members.find((m) => m.memberId === memberId);
    if (!member) return;

    if (action === 'pay') {
      $('payMemberId').value = member.memberId;
      $('paySummary').textContent = `${member.fullName} (${member.memberId}) • ${member.plan} • Balance Due: ${inr(member.balanceDue)}`;
      $('payAmount').value = member.balanceDue;
      $('payNotes').value = '';
      openModal('payDialog');
    }

    if (action === 'renew') {
      $('renewMemberId').value = member.memberId;
      $('renewSummary').textContent = `${member.fullName} (${member.memberId}) • Current Plan: ${member.plan} (Expires ${member.expiryDate})`;
      $('renewPlan').value = member.plan;
      $('renewStartDate').value = fmtDate(new Date());
      $('renewPaidAmount').value = member.planFee;
      openModal('renewDialog');
    }

    if (action === 'consent') {
      const nextConsent = member.reminderConsent === 'Yes' ? 'No' : 'Yes';
      try {
        if (state.mode === 'live') {
          await postLiveAction({ action: 'updateConsent', memberId, consent: nextConsent });
        } else {
          const idx = state.data.members.findIndex((m) => m.memberId === memberId);
          state.data.members[idx] = computeMemberFields({ ...member, reminderConsent: nextConsent }, state.data.plans);
          saveDemoData();
          renderAll();
        }
        showToast(`${member.fullName} WhatsApp reminder consent updated to ${nextConsent}.`);
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  $('payForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const memberId = $('payMemberId').value;
    const amount = Number($('payAmount').value) || 0;
    const mode = $('payMode').value;
    const notes = $('payNotes').value.trim() || 'Paid via Owner Dashboard';
    try {
      if (state.mode === 'live') {
        await postLiveAction({ action: 'markPaid', memberId, amount, mode, notes });
      } else {
        const idx = state.data.members.findIndex((m) => m.memberId === memberId);
        const m = state.data.members[idx];
        const updated = computeMemberFields({ ...m, paidAmount: m.paidAmount + amount }, state.data.plans);
        state.data.members[idx] = updated;
        state.data.payments.unshift({
          paymentId: `PAY-${String(state.data.payments.length + 1).padStart(4, '0')}`,
          paymentDate: `${fmtDate(new Date())} ${new Date().toTimeString().slice(0, 5)}`,
          memberId: m.memberId,
          memberName: m.fullName,
          plan: m.plan,
          amount,
          mode,
          status: updated.feeStatus,
          notes,
        });
        saveDemoData();
        renderAll();
      }
      closeModal('payDialog');
      showToast(`Payment of ${inr(amount)} recorded for ${memberId}!`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  $('renewPlan').addEventListener('change', (e) => {
    const fee = e.target.options[e.target.selectedIndex]?.dataset?.fee;
    if (fee) $('renewPaidAmount').value = fee;
  });

  $('renewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      action: 'renewMember',
      memberId: $('renewMemberId').value,
      plan: $('renewPlan').value,
      startDate: $('renewStartDate').value,
      paidAmount: Number($('renewPaidAmount').value) || 0,
      mode: $('renewMode').value,
      notes: 'Membership renewal',
    };
    try {
      if (state.mode === 'live') {
        await postLiveAction(payload);
      } else {
        const idx = state.data.members.findIndex((m) => m.memberId === payload.memberId);
        const m = state.data.members[idx];
        const updated = computeMemberFields({
          ...m,
          plan: payload.plan,
          startDate: payload.startDate,
          paidAmount: payload.paidAmount,
          lastReminderSent: '',
        }, state.data.plans);
        state.data.members[idx] = updated;
        if (payload.paidAmount > 0) {
          state.data.payments.unshift({
            paymentId: `PAY-${String(state.data.payments.length + 1).padStart(4, '0')}`,
            paymentDate: `${fmtDate(new Date())} ${new Date().toTimeString().slice(0, 5)}`,
            memberId: m.memberId,
            memberName: m.fullName,
            plan: payload.plan,
            amount: payload.paidAmount,
            mode: payload.mode,
            status: updated.feeStatus,
            notes: payload.notes,
          });
        }
        saveDemoData();
        renderAll();
      }
      closeModal('renewDialog');
      showToast(`${payload.memberId} renewed on ${payload.plan}!`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Export CSV
  $('exportCsvBtn').addEventListener('click', () => {
    const rows = getFilteredMembers();
    const headers = ['Member ID', 'Full Name', 'WhatsApp', 'Plan', 'Start Date', 'Expiry Date', 'Days Left', 'Plan Fee', 'Paid', 'Balance Due', 'Fee Status', 'Membership Status', 'Consent'];
    const csvLines = [headers.join(',')];
    rows.forEach((m) => {
      csvLines.push([
        m.memberId, m.fullName, m.whatsappNumber, m.plan, m.startDate, m.expiryDate,
        m.daysLeft, m.planFee, m.paidAmount, m.balanceDue, m.feeStatus, m.membershipStatus, m.reminderConsent,
      ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
    });
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gym_members_${fmtDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Init
  if (localStorage.getItem(STORAGE_KEYS.API_URL)) fetchLiveData();
  else loadDemoData();
})();
