# WhatsApp Business Cloud API — Template & Setup

Is guide ke through aap Meta WhatsApp Business Cloud API ke liye **approved reminder template** bana sakte hain — sirf **opted-in (`Reminder Consent = Yes`)** members ke liye.

---

## 1. Template Details (Meta WhatsApp Manager mein create karein)

- **Category:** `Utility`
- **Template Name:** `gym_renewal_reminder`
- **Language:** `en` (Hinglish text English script mein `en` category ke andar easily approve ho jaata hai!)

### Body Text (Option A — Hinglish, Recommended)

```text
Hi {{1}}, aapka {{2}} gym plan {{3}} ko expire hone wala hai (sirf 3 din baaki hain).

Renewal Amount: {{4}}

Apna workout streak maintain rakhne ke liye reception pe ya UPI se renew kar lein. Koi sawaal ho to yahan reply karein.

— {{5}}
```

### Body Text (Option B — Pure English)

```text
Hi {{1}}, your {{2}} gym membership expires on {{3}} (in 3 days).

Renewal Fee: {{4}}

Please renew at the reception or via UPI to continue uninterrupted workouts. Reply here if you have any questions.

— {{5}}
```

### Footer (Optional)

```text
Reply STOP to unsubscribe from reminders.
```

### Sample Values (Meta approval ke waqt daalein)

| Variable | Meaning | Sample Value |
| --- | --- | --- |
| `{{1}}` | Member Name | `Aarav Sharma` |
| `{{2}}` | Plan Name | `Monthly` |
| `{{3}}` | Expiry Date | `2026-12-25` |
| `{{4}}` | Plan Fee | `₹1,500` |
| `{{5}}` | Gym Name | `IronPulse Fitness Studio` |

---

## 2. Meta Developer App Setup (5 Minutes)

1. Go to [Meta for Developers](https://developers.facebook.com/) → **My Apps** → **Create App** → **Other** → **Business**.
2. Add product: **WhatsApp**.
3. Open **WhatsApp → API Setup**:
   - Copy your **Phone Number ID** → paste in n8n node `Send WhatsApp Cloud API Template` (`YOUR_WHATSAPP_PHONE_NUMBER_ID`).
   - Add a **Test Recipient Number** for initial testing.
4. For production (permanent token):
   - Go to **Business Settings → Users → System Users** → Create a System User (Admin).
   - Assign your WhatsApp Business Account & generate a **Permanent Token** with `whatsapp_business_messaging` and `whatsapp_business_management` permissions.
   - In **n8n**, create a **Header Auth** credential:
     - **Name:** `Authorization`
     - **Value:** `Bearer YOUR_PERMANENT_META_TOKEN`

---

## 3. Compliance & Opt-In Rules (Bahut Zaroori!)

- **Only Opted-In Members:** Google Form mein explicit consent question rakha gaya hai (`Yes, send me WhatsApp renewal reminders`). n8n workflow **automatically skips** any row where `Reminder Consent != Yes`.
- **Opt-Out Support:** Agar koi member `STOP` reply kare, to `Members` sheet mein unka `Reminder Consent` column `No` kar dein (ya Owner Dashboard se ek click mein toggle karein).
- **No Spam:** n8n duplicate check karta hai (`Last Reminder Sent` today's date se match ho to skip).
