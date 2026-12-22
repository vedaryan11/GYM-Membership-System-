"""
Generate a high-DPI PNG QR code for your Gym's Reception Google Form.

Usage:
    pip install qrcode[pil]
    python generate_qr.py "https://docs.google.com/forms/d/e/YOUR_FORM_ID/viewform"

Outputs:
    reception_qr.png (in the current directory)
"""

import sys
from pathlib import Path


def main() -> None:
    try:
        import qrcode
    except ImportError:
        print("Missing package: qrcode[pil]")
        print("Install with: pip install qrcode[pil]")
        print("Tip: Ya bina install kiye qr_poster.html browser mein open kar lein!")
        sys.exit(1)

    if len(sys.argv) < 2:
        form_url = input("Paste your Google Form Public URL: ").strip()
    else:
        form_url = sys.argv[1].strip()

    if not form_url:
        print("Error: Google Form URL cannot be empty.")
        sys.exit(1)

    out_path = Path(sys.argv[2]) if len(sys.argv) >= 3 else Path("reception_qr.png")

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=12,
        border=4,
    )
    qr.add_data(form_url)
    qr.make(fit=True)

    img = qr.make_image(fill_color="#0f172a", back_color="#ffffff")
    img.save(out_path)
    print(f"Saved high-DPI reception QR code to: {out_path.resolve()}")


if __name__ == "__main__":
    main()
