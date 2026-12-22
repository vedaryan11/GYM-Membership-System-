# Automated Gym Membership System (6-Step Complete Setup)

Is folder mein reel wala **poora 6-step gym automation system** ready-to-use files ke saath bana diya gaya hai:

```text
gym/
├── apps-script/
│   └── Code.gs                              # 1️⃣ & 2️⃣ One-click Google Form + Sheets + Formulas + Web App API
├── qr-generator/
│   ├── qr_poster.html                       # 3️⃣ Printable A4/A5 Reception QR Standee (offline, no install!)
│   ├── qrcode_min.js                        # Offline ISO 18004 QR SVG encoder
│   └── generate_qr.py                       # Optional Python script (high-DPI PNG export)
├── n8n/
│   └── gym_renewal_reminder_workflow.json   # 4️⃣ Ready-to-import n8n daily 9 AM workflow
├── whatsapp/
│   ├── template_config.md                   # 5️⃣ Meta WhatsApp Cloud API template & setup guide
│   └── sample_payload.json                  # Sample API request payload
├── dashboard/
│   ├── index.html                           # 6️⃣ Live Owner Dashboard (works in Demo Mode right now!)
│   ├── styles.css
│   └── app.js
└── README.md                                # Yeh step-by-step Hinglish guide
```

---

## Step 1 & 2 — Google Form + Google Sheets (Ek Click Mein Setup)

1. Ek **nayi Google Sheet** banayein (e.g., `IronPulse Gym Manager`).
2. Menu mein jayein: **Extensions → Apps Script**.
3. `Code.gs` ka poora code delete karke [apps-script/Code.gs](apps-script/Code.gs) paste karein aur **Save (`Ctrl+S`)** karein.
4. Upar function dropdown mein **`setupGymSystem`** select karein aur **Run** click karein (first time Google permissions maangega → Allow karein).
5. **Auto-create ho jaayega:**
   - **Google Form** (Full Name, WhatsApp Number, Plan, Start Date, Payment Status, Amount Paid, Payment Mode, **WhatsApp Reminder Consent**)
   - **`Plans` tab** (Monthly ₹1,500 / 30d, Quarterly ₹4,000 / 90d, Half-Yearly ₹7,500 / 180d, Yearly ₹14,000 / 365d — aap prices yahan edit kar sakte hain!)
   - **`Members` tab** (auto `Member ID`, `Expiry Date`, `Days Left`, `Plan Fee`, `Fee Status`, `Balance Due`, `Membership Status`, `Eligible for Reminder` formulas + color coding!)
   - **`Payments` tab** (auto payment ledger)
   - **`Reminder_Logs` tab** (n8n ke WhatsApp logs)
   - **`Dashboard` tab** (built-in Sheet KPI summary)
   - **`Config` tab** (aapka Form Public URL aur Google Sheet ID yahan save milega)
   - **`onFormSubmit` trigger** (form bharte hi record `Members` aur `Payments` mein auto-save!)

> **Tip:** Google Sheet refresh karte hi upar **"Gym Automation"** custom menu aa jaayega. Test karne ke liye **Gym Automation → 2. Create Sample Demo Members** chala sakte hain!

---

## Step 3 — Reception QR Code Poster

1. Google Sheet mein **Gym Automation → 3. Show Form & QR Link** click karke **Public Form URL** copy karein.
2. Browser mein [qr-generator/qr_poster.html](qr-generator/qr_poster.html) open karein (internet ya Python ki zaroorat nahi!).
3. Apna **Google Form Public URL**, **Gym Name**, aur **Brand Color** daalein.
4. **Print / Save Standee PDF** ya **Download PNG** click karke reception desk pe lagayein!

*(Optional Python CLI: `pip install qrcode[pil]` phir `python qr-generator/generate_qr.py "<FORM_URL>"`)*

---

## Step 4 & 5 — n8n Daily Check + WhatsApp Business Cloud API

1. Pehle [whatsapp/template_config.md](whatsapp/template_config.md) follow karke Meta Developer App mein `gym_renewal_reminder` template approve karwayein aur apna **Phone Number ID** + **Permanent Token** lein.
2. Apne **n8n** mein jayein → **Workflows → Import from File** → [n8n/gym_renewal_reminder_workflow.json](n8n/gym_renewal_reminder_workflow.json) import karein.
3. Sirf 3 placeholders replace karein:
   - `YOUR_GOOGLE_SHEET_ID` → `Config` tab se apna Sheet ID daalein (3 Google Sheets nodes mein).
   - `YOUR_WHATSAPP_PHONE_NUMBER_ID` → HTTP Request node ke URL mein daalein.
   - Credentials connect karein: **Google Sheets OAuth2** aur **Header Auth** (`Authorization: Bearer YOUR_PERMANENT_META_TOKEN`).
4. Workflow ko **Active** toggle kar dein!

**What it does every morning at 9:00 AM IST:**
- Reads `Members` tab.
- Strictly filters **only** members where:
  - `Reminder Consent == Yes`
  - `Days Left == 3` (`EXACT_DAY_ONLY = true`; aap `false` karke `0–3` days window bhi rakh sakte hain)
  - `Last Reminder Sent` is not today (duplicate prevention!)
- Sends WhatsApp Business Cloud API template message.
- On success → updates `Last Reminder Sent` in `Members` & appends `SENT` to `Reminder_Logs`.
- On failure → appends `FAILED` + error reason to `Reminder_Logs`.

---

## Step 6 — Owner Dashboard (Live + Demo Mode)

- **Abhi turant dekhne ke liye:** Browser mein [dashboard/index.html](dashboard/index.html) double-click karke open karein — sample data ke saath **Demo Mode** mein poora dashboard kaam karega (Add Member, Mark Paid, Renew, Consent Toggle, Filters, CSV Export, Dark/Light Theme).
- **Apni Live Google Sheet se connect karne ke liye:**
  1. Apps Script editor mein: **Deploy → New deployment → Type: Web app**
  2. **Execute as:** `Me` | **Who has access:** `Anyone`
  3. **Deploy** click karke Web App URL copy karein.
  4. Optional security: Sheet menu **Gym Automation → 6. Set/Update Dashboard API Token** se ek secret password set karein.
  5. Dashboard mein **Connect Sheet** click karein, Web App URL (aur Token, agar set kiya hai) paste karein → **Save & Sync**!

---

## End-to-End Testing Checklist

- [ ] Reception QR scan karke test form submission karein (`Consent = Yes`, `Start Date = 27 days ago` Monthly plan ke liye).
- [ ] Check karein `Members` tab mein auto `GYM-001`, `Expiry Date`, `Days Left = 3`, `Eligible for Reminder = YES` aaya ya nahi.
- [ ] `n8n` mein **Test workflow** click karke apna test WhatsApp number pe reminder verify karein.
- [ ] Check karein `Members` mein `Last Reminder Sent` update hua aur `Reminder_Logs` mein `SENT` entry aayi.
- [ ] Owner Dashboard open karke live KPIs, Pending Fees, Payments, aur Reminder Logs verify karein.
