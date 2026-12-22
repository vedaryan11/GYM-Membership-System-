/**
 * ============================================================================
 * GYM MEMBERSHIP AUTOMATION SYSTEM — Google Apps Script (All-in-One)
 * ============================================================================
 * Covers:
 *   1. Google Form creation (Name, WhatsApp, Plan, Start Date, Payment, Consent)
 *   2. Google Sheets setup (Plans, Members, Payments, Reminder_Logs, Dashboard, Config)
 *   3. Auto-formulas for Expiry Date, Days Left, Fee Status, Balance, Reminder Queue
 *   4. onFormSubmit trigger -> generates Member ID (GYM-001), normalizes phone, logs payment
 *   5. Built-in Sheet Menu ("Gym Automation")
 *   6. Web App API (doGet / doPost) for the standalone HTML Owner Dashboard
 *
 * HOW TO USE:
 *   1. Create a new Google Sheet.
 *   2. Go to Extensions -> Apps Script.
 *   3. Paste this entire file into Code.gs and Save (Ctrl+S).
 *   4. Select `setupGymSystem` from the function dropdown and click Run.
 *   5. Authorize the requested permissions.
 *   6. Done! Your Google Form, Sheets tabs, formulas, dashboard, and trigger are live.
 * ============================================================================
 */

const SHEETS = {
  CONFIG: 'Config',
  PLANS: 'Plans',
  MEMBERS: 'Members',
  PAYMENTS: 'Payments',
  LOGS: 'Reminder_Logs',
  DASHBOARD: 'Dashboard',
};

const DEFAULT_PLANS = [
  ['Monthly', 30, 1500, '1 Month Full Gym Access'],
  ['Quarterly', 90, 4000, '3 Months Full Gym Access (Save ₹500)'],
  ['Half-Yearly', 180, 7500, '6 Months Full Gym Access (Save ₹1,500)'],
  ['Yearly', 365, 14000, '12 Months Full Gym Access (Save ₹4,000)'],
];

/**
 * Adds custom menu when the spreadsheet opens.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Gym Automation')
    .addItem('1. Run Initial Setup (Form + Sheets)', 'setupGymSystem')
    .addItem('2. Create Sample Demo Members', 'seedDemoMembers')
    .addSeparator()
    .addItem('3. Show Form & QR Link', 'showFormLinksDialog')
    .addItem('4. Check Expiring in 3 Days (Preview)', 'previewExpiringMembers')
    .addItem('5. Re-apply Member Formulas', 'reapplyAllMemberFormulas')
    .addSeparator()
    .addItem('6. Set/Update Dashboard API Token', 'promptSetApiToken')
    .addToUi();
}

/**
 * ONE-CLICK FULL SETUP
 * Creates all sheets, formulas, formatting, linked Google Form, and submit trigger.
 */
function setupGymSystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Asia/Kolkata');

  setupPlansSheet_(ss);
  setupMembersSheet_(ss);
  setupPaymentsSheet_(ss);
  setupReminderLogsSheet_(ss);
  setupDashboardSheet_(ss);
  const configSheet = setupConfigSheet_(ss);

  // Create and link Google Form (if not already created)
  let formUrl = getConfigValue_(configSheet, 'Form Public URL');
  let formEditUrl = getConfigValue_(configSheet, 'Form Edit URL');

  if (!formUrl) {
    const formInfo = createLinkedGymForm_(ss);
    formUrl = formInfo.publicUrl;
    formEditUrl = formInfo.editUrl;
    setConfigValue_(configSheet, 'Form Public URL', formUrl);
    setConfigValue_(configSheet, 'Form Edit URL', formEditUrl);
    setConfigValue_(configSheet, 'Form ID', formInfo.formId);
    setConfigValue_(configSheet, 'Google Sheet ID', ss.getId());
  }

  installFormSubmitTrigger_(ss);

  // Keep Dashboard first for instant visibility
  const dash = ss.getSheetByName(SHEETS.DASHBOARD);
  if (dash) {
    ss.setActiveSheet(dash);
    ss.moveActiveSheet(1);
  }

  SpreadsheetApp.getUi().alert(
    'Gym System Setup Complete!',
    'All tabs, formulas, dashboard, and trigger are ready.\n\n' +
      'Google Form (Share / Reception QR):\n' + formUrl + '\n\n' +
      'Next step: Copy this Form URL into qr-generator/qr_poster.html to print your Reception QR standee!',
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

/**
 * Creates the Plans reference tab.
 */
function setupPlansSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.PLANS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.PLANS);
  }
  if (sheet.getLastRow() === 0) {
    const headers = [['Plan Name', 'Duration (Days)', 'Fee (INR)', 'Description']];
    sheet.getRange(1, 1, 1, 4).setValues(headers);
    sheet.getRange(2, 1, DEFAULT_PLANS.length, 4).setValues(DEFAULT_PLANS);
    styleHeaderRow_(sheet, 4, '#111827');
    sheet.getRange(2, 3, DEFAULT_PLANS.length, 1).setNumberFormat('₹#,##0');
    sheet.setColumnWidths(1, 1, 150);
    sheet.setColumnWidths(2, 1, 130);
    sheet.setColumnWidths(3, 1, 120);
    sheet.setColumnWidths(4, 1, 280);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Creates the Members master tab with auto-formulas and conditional formatting.
 */
function setupMembersSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.MEMBERS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.MEMBERS);
  }

  const headers = [[
    'Member ID',
    'Joined At',
    'Full Name',
    'WhatsApp Number',
    'Plan',
    'Start Date',
    'Expiry Date',
    'Days Left',
    'Plan Fee',
    'Paid Amount',
    'Fee Status',
    'Balance Due',
    'Membership Status',
    'Reminder Consent',
    'Eligible for Reminder',
    'Last Reminder Sent',
    'Notes',
  ]];

  sheet.getRange(1, 1, 1, headers[0].length).setValues(headers);
  styleHeaderRow_(sheet, headers[0].length, '#0f172a');
  sheet.setFrozenRows(1);

  // Column widths
  const widths = [105, 145, 170, 140, 120, 110, 110, 90, 100, 105, 105, 105, 140, 125, 140, 140, 200];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));

  // Pre-seed formulas for rows 2..500 so even manually added rows auto-calculate
  applyMemberFormulasForRange_(sheet, 2, 500);

  // Formatting
  sheet.getRange('B2:B500').setNumberFormat('yyyy-mm-dd hh:mm');
  sheet.getRange('D2:D500').setNumberFormat('@'); // Plain text preserves phone digits
  sheet.getRange('F2:G500').setNumberFormat('yyyy-mm-dd');
  sheet.getRange('H2:H500').setNumberFormat('0');
  sheet.getRange('I2:J500').setNumberFormat('₹#,##0');
  sheet.getRange('L2:L500').setNumberFormat('₹#,##0');
  sheet.getRange('P2:P500').setNumberFormat('yyyy-mm-dd hh:mm');

  // Data validation dropdowns
  const plansSheet = ss.getSheetByName(SHEETS.PLANS);
  const planRule = SpreadsheetApp.newDataValidation()
    .requireValueInRange(plansSheet.getRange('A2:A50'), true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange('E2:E500').setDataValidation(planRule);

  const consentRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Yes', 'No'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange('N2:N500').setDataValidation(consentRule);

  // Conditional formatting for Status & Fee Status
  const rules = [];
  const feeRange = sheet.getRange('K2:K500');
  const statusRange = sheet.getRange('M2:M500');
  const eligibleRange = sheet.getRange('O2:O500');

  rules.push(buildTextRule_(feeRange, 'Paid', '#dcfce7', '#166534'));
  rules.push(buildTextRule_(feeRange, 'Partial', '#fef9c3', '#854d0e'));
  rules.push(buildTextRule_(feeRange, 'Pending', '#fee2e2', '#991b1b'));

  rules.push(buildTextRule_(statusRange, 'Active', '#dcfce7', '#166534'));
  rules.push(buildTextRule_(statusRange, 'Expiring Soon', '#ffedd5', '#9a3412'));
  rules.push(buildTextRule_(statusRange, 'Expired', '#fee2e2', '#991b1b'));

  rules.push(buildTextRule_(eligibleRange, 'YES', '#dbeafe', '#1e40af'));

  sheet.setConditionalFormatRules(rules);
  return sheet;
}

/**
 * Applies row-level formulas in Members tab.
 */
function applyMemberFormulasForRange_(sheet, startRow, numRows) {
  const formulas = [];
  for (let i = 0; i < numRows; i++) {
    const r = startRow + i;
    formulas.push([
      `=IF(OR(E${r}="",F${r}=""),"",F${r}+IFERROR(VLOOKUP(E${r},Plans!$A$2:$C$50,2,FALSE),30))`, // G: Expiry Date
      `=IF(G${r}="","",INT(G${r})-TODAY())`,                                                     // H: Days Left
      `=IF(E${r}="","",IFERROR(VLOOKUP(E${r},Plans!$A$2:$C$50,3,FALSE),0))`,                     // I: Plan Fee
    ]);
  }
  sheet.getRange(startRow, 7, numRows, 3).setFormulas(formulas);

  const statusFormulas = [];
  for (let i = 0; i < numRows; i++) {
    const r = startRow + i;
    statusFormulas.push([
      `=IF(I${r}="","",IF(N(J${r})>=I${r},"Paid",IF(N(J${r})>0,"Partial","Pending")))`,         // K: Fee Status
      `=IF(I${r}="","",MAX(0,I${r}-N(J${r})))`,                                                 // L: Balance Due
      `=IF(G${r}="","",IF(H${r}<0,"Expired",IF(H${r}<=3,"Expiring Soon","Active")))`,           // M: Membership Status
    ]);
  }
  sheet.getRange(startRow, 11, numRows, 3).setFormulas(statusFormulas);

  const eligFormulas = [];
  for (let i = 0; i < numRows; i++) {
    const r = startRow + i;
    eligFormulas.push([
      `=IF(A${r}="","",IF(AND(UPPER(TRIM(N${r}))="YES",H${r}>=0,H${r}<=3),"YES","NO"))`,       // O: Eligible
    ]);
  }
  sheet.getRange(startRow, 15, numRows, 1).setFormulas(eligFormulas);
}

/**
 * Menu action to repair Member formulas if accidentally deleted.
 */
function reapplyAllMemberFormulas() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.MEMBERS);
  applyMemberFormulasForRange_(sheet, 2, 500);
  SpreadsheetApp.getUi().alert('Member formulas re-applied for rows 2–501.');
}

/**
 * Creates the Payments ledger tab.
 */
function setupPaymentsSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.PAYMENTS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.PAYMENTS);
  }
  const headers = [[
    'Payment ID',
    'Payment Date',
    'Member ID',
    'Member Name',
    'Plan',
    'Amount (INR)',
    'Payment Mode',
    'Status',
    'Reference / Notes',
  ]];
  sheet.getRange(1, 1, 1, headers[0].length).setValues(headers);
  styleHeaderRow_(sheet, headers[0].length, '#065f46');
  sheet.setFrozenRows(1);
  sheet.getRange('B2:B1000').setNumberFormat('yyyy-mm-dd hh:mm');
  sheet.getRange('F2:F1000').setNumberFormat('₹#,##0');
  const widths = [110, 145, 105, 170, 120, 120, 120, 100, 220];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
  return sheet;
}

/**
 * Creates the Reminder_Logs tab for n8n audit history.
 */
function setupReminderLogsSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.LOGS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.LOGS);
  }
  const headers = [[
    'Log Timestamp',
    'Member ID',
    'Member Name',
    'WhatsApp Number',
    'Plan',
    'Expiry Date',
    'Status',
    'Message ID / Error',
    'Channel',
  ]];
  sheet.getRange(1, 1, 1, headers[0].length).setValues(headers);
  styleHeaderRow_(sheet, headers[0].length, '#1e3a8a');
  sheet.setFrozenRows(1);
  sheet.getRange('A2:A2000').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange('D2:D2000').setNumberFormat('@');
  sheet.getRange('F2:F2000').setNumberFormat('yyyy-mm-dd');
  const widths = [155, 105, 170, 140, 110, 110, 95, 250, 110];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
  return sheet;
}

/**
 * Creates the Config tab storing Gym settings & URLs.
 */
function setupConfigSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.CONFIG);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.CONFIG);
  }
  if (sheet.getLastRow() === 0) {
    const rows = [
      ['Setting', 'Value', 'Notes'],
      ['Gym Name', 'IronPulse Fitness Studio', 'Shown on Dashboard & WhatsApp reminders'],
      ['Owner Name', 'Gym Owner', 'Optional'],
      ['Owner WhatsApp', '919876543210', 'For daily summary notifications'],
      ['Reminder Days Before Expiry', '3', 'n8n checks memberships expiring in these many days'],
      ['Currency', 'INR', 'Display currency'],
      ['Default Country Code', '91', 'Added automatically to 10-digit numbers'],
      ['Google Sheet ID', ss.getId(), 'Copy this ID into n8n workflow nodes'],
      ['Form ID', '', 'Auto-filled by setupGymSystem()'],
      ['Form Public URL', '', 'Use this URL in qr-generator/qr_poster.html'],
      ['Form Edit URL', '', 'To customize form questions/theme'],
      ['Dashboard Web App URL', '', 'Paste after Deploy -> New deployment -> Web app'],
    ];
    sheet.getRange(1, 1, rows.length, 3).setValues(rows);
    styleHeaderRow_(sheet, 3, '#334155');
    sheet.setColumnWidth(1, 220);
    sheet.setColumnWidth(2, 360);
    sheet.setColumnWidth(3, 300);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Creates the built-in Google Sheets Owner Dashboard tab.
 */
function setupDashboardSheet_(ss) {
  let sheet = ss.getSheetByName(SHEETS.DASHBOARD);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.DASHBOARD);
  }
  sheet.clear();
  sheet.setHiddenGridlines(true);

  // Title banner
  sheet.getRange('A1:H1').merge().setValue('GYM MEMBERSHIP OWNER DASHBOARD');
  sheet.getRange('A1:H1')
    .setBackground('#0f172a')
    .setFontColor('#ffffff')
    .setFontSize(16)
    .setFontWeight('bold')
    .setHorizontalAlignment('left')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 46);

  sheet.getRange('A2:H2').merge().setValue('Auto-updated from Members, Payments & Reminder_Logs • Last refreshed automatically');
  sheet.getRange('A2:H2').setFontColor('#64748b').setFontSize(10);
  sheet.setRowHeight(2, 22);

  // KPI Cards Row 4-5
  const kpisTop = [
    ['A', 'B', 'TOTAL MEMBERS', '=COUNTA(Members!A2:A500)', '#1e293b', '#f8fafc', '0'],
    ['C', 'D', 'ACTIVE MEMBERS', '=COUNTIF(Members!M2:M500,"Active")+COUNTIF(Members!M2:M500,"Expiring Soon")', '#166534', '#f0fdf4', '0'],
    ['E', 'F', 'EXPIRING IN 3 DAYS', '=COUNTIF(Members!M2:M500,"Expiring Soon")', '#9a3412', '#fff7ed', '0'],
    ['G', 'H', 'EXPIRED MEMBERS', '=COUNTIF(Members!M2:M500,"Expired")', '#991b1b', '#fef2f2', '0'],
  ];

  const kpisBottom = [
    ['A', 'B', 'PENDING FEE MEMBERS', '=COUNTIF(Members!K2:K500,"Pending")+COUNTIF(Members!K2:K500,"Partial")', '#991b1b', '#fef2f2', '0'],
    ['C', 'D', 'PENDING FEES (INR)', '=SUM(Members!L2:L500)', '#b45309', '#fffbeb', '₹#,##0'],
    ['E', 'F', 'TOTAL COLLECTED (INR)', '=SUM(Payments!F2:F1000)', '#065f46', '#ecfdf5', '₹#,##0'],
    ['G', 'H', 'WHATSAPP OPTED-IN', '=COUNTIF(Members!N2:N500,"Yes")', '#1e40af', '#eff6ff', '0'],
  ];

  renderKpiRow_(sheet, 4, kpisTop);
  renderKpiRow_(sheet, 7, kpisBottom);

  // Plan-wise Breakdown table (Row 10)
  sheet.getRange('A10:D10').merge().setValue('PLAN-WISE BREAKDOWN')
    .setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('A11:D11').setValues([['Plan', 'Active', 'Total Members', 'Collected (INR)']]);
  styleHeaderRowRange_(sheet.getRange('A11:D11'), '#334155');
  DEFAULT_PLANS.forEach((p, idx) => {
    const r = 12 + idx;
    sheet.getRange(r, 1, 1, 4).setValues([[
      `=Plans!A${2 + idx}`,
      `=COUNTIFS(Members!E2:E500,A${r},Members!M2:M500,"Active")+COUNTIFS(Members!E2:E500,A${r},Members!M2:M500,"Expiring Soon")`,
      `=COUNTIF(Members!E2:E500,A${r})`,
      `=SUMIF(Payments!E2:E1000,A${r},Payments!F2:F1000)`,
    ]]);
  });
  sheet.getRange('D12:D15').setNumberFormat('₹#,##0');

  // Reminder Stats (Row 10 right side)
  sheet.getRange('F10:H10').merge().setValue('REMINDER SUMMARY')
    .setBackground('#1e3a8a').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('F11:H14').setValues([
    ['Queue (Eligible Today)', '=COUNTIF(Members!O2:O500,"YES")', 'Opted-in & 0–3 days left'],
    ['Reminders Sent (All Time)', '=COUNTIF(Reminder_Logs!G2:G2000,"SENT")', 'Via WhatsApp Cloud API'],
    ['Failed Reminders', '=COUNTIF(Reminder_Logs!G2:G2000,"FAILED")', 'Check Reminder_Logs tab'],
    ['Payments Logged', '=COUNTA(Payments!A2:A1000)', 'Total transactions'],
  ]);
  sheet.getRange('F11:F14').setFontWeight('bold');
  sheet.getRange('H11:H14').setFontColor('#64748b');

  // Expiring Soon Live Table (Row 17)
  sheet.getRange('A17:H17').merge().setValue('EXPIRING IN 0–3 DAYS (WHATSAPP RENEWAL QUEUE)')
    .setBackground('#9a3412').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('A18:H18').setValues([['Member ID', 'Name', 'WhatsApp', 'Plan', 'Expiry Date', 'Days Left', 'Consent', 'Fee Status']]);
  styleHeaderRowRange_(sheet.getRange('A18:H18'), '#475569');
  sheet.getRange('A19').setFormula(
    '=IFERROR(QUERY(Members!A2:P500,"SELECT A,C,D,E,G,H,N,K WHERE H>=0 AND H<=3 ORDER BY H ASC",0),"No memberships expiring in the next 3 days.")'
  );
  sheet.getRange('E19:E40').setNumberFormat('yyyy-mm-dd');

  // Pending Fees Live Table (Row 28)
  sheet.getRange('A28:H28').merge().setValue('PENDING / PARTIAL FEES FOLLOW-UP')
    .setBackground('#991b1b').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('A29:H29').setValues([['Member ID', 'Name', 'WhatsApp', 'Plan', 'Plan Fee', 'Paid', 'Balance Due', 'Status']]);
  styleHeaderRowRange_(sheet.getRange('A29:H29'), '#475569');
  sheet.getRange('A30').setFormula(
    '=IFERROR(QUERY(Members!A2:P500,"SELECT A,C,D,E,I,J,L,K WHERE L>0 ORDER BY L DESC",0),"All fees are fully paid!")'
  );
  sheet.getRange('E30:G60').setNumberFormat('₹#,##0');

  // Column widths
  const widths = [125, 160, 140, 120, 115, 105, 115, 150];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
  return sheet;
}

/**
 * Helper to draw a 2-column KPI card row.
 */
function renderKpiRow_(sheet, startRow, items) {
  sheet.setRowHeight(startRow, 22);
  sheet.setRowHeight(startRow + 1, 38);
  items.forEach(([c1, c2, label, formula, textColor, bgColor, numFormat]) => {
    const labelRange = sheet.getRange(`${c1}${startRow}:${c2}${startRow}`);
    const valRange = sheet.getRange(`${c1}${startRow + 1}:${c2}${startRow + 1}`);
    labelRange.merge().setValue(label)
      .setBackground(bgColor)
      .setFontColor('#475569')
      .setFontSize(9)
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('bottom');
    valRange.merge().setFormula(formula)
      .setBackground(bgColor)
      .setFontColor(textColor)
      .setFontSize(20)
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setNumberFormat(numFormat);
    sheet.getRange(`${c1}${startRow}:${c2}${startRow + 1}`)
      .setBorder(true, true, true, true, false, false, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  });
}

/**
 * Creates the Google Form and links responses to this spreadsheet.
 */
function createLinkedGymForm_(ss) {
  const gymName = getConfigValue_(ss.getSheetByName(SHEETS.CONFIG), 'Gym Name') || 'Our Gym';
  const form = FormApp.create(`${gymName} — Member Registration`);
  form.setDescription(
    'Welcome! Please fill this quick form to activate your gym membership. ' +
      'Your expiry date and fee receipt will be recorded automatically.'
  );
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setConfirmationMessage(
    'Thank you for joining! Aapki membership register ho gayi hai. ' +
      'Agar aapne WhatsApp reminder select kiya hai, to expiry se 3 din pehle aapko reminder mil jayega.'
  );

  // 1. Full Name
  form.addTextItem().setTitle('Full Name').setRequired(true);

  // 2. WhatsApp Number (10 digits validation)
  const phoneValidation = FormApp.createTextValidation()
    .setHelpText('Please enter a valid 10-digit WhatsApp number (e.g., 9876543210) or with country code.')
    .requireTextMatchesPattern('^[+]?[0-9\\s-]{10,15}$')
    .build();
  form.addTextItem()
    .setTitle('WhatsApp Number')
    .setHelpText('10-digit mobile number active on WhatsApp (e.g., 9876543210)')
    .setValidation(phoneValidation)
    .setRequired(true);

  // 3. Membership Plan (synced from Plans sheet)
  const plansSheet = ss.getSheetByName(SHEETS.PLANS);
  const planValues = plansSheet.getRange(2, 1, Math.max(1, plansSheet.getLastRow() - 1), 3).getValues()
    .filter((r) => r[0])
    .map((r) => `${r[0]} (₹${r[2]} / ${r[1]} days)`);

  form.addMultipleChoiceItem()
    .setTitle('Membership Plan')
    .setChoiceValues(planValues)
    .setRequired(true);

  // 4. Start Date
  form.addDateItem()
    .setTitle('Start Date')
    .setHelpText('Aaj ya jab se aap gym shuru kar rahe hain.')
    .setRequired(true);

  // 5. Payment Status
  form.addMultipleChoiceItem()
    .setTitle('Payment Status')
    .setChoiceValues(['Paid Full (UPI / Cash / Card)', 'Partial Paid', 'Pending (Pay at Reception)'])
    .setRequired(true);

  // 6. Paid Amount (optional)
  const amtValidation = FormApp.createTextValidation()
    .setHelpText('Enter numbers only (e.g., 1500). Leave blank if full paid or pending.')
    .requireNumberGreaterThanOrEqualTo(0)
    .build();
  form.addTextItem()
    .setTitle('Amount Paid (INR) - Optional')
    .setHelpText('Sirf tab bharein jab Partial Paid ho. Full Paid pe blank chhod sakte hain.')
    .setValidation(amtValidation)
    .setRequired(false);

  // 7. Payment Mode
  form.addListItem()
    .setTitle('Payment Mode')
    .setChoiceValues(['UPI', 'Cash', 'Card', 'Bank Transfer', 'Pending'])
    .setRequired(false);

  // 8. WhatsApp Reminder Consent (Opt-in!)
  form.addMultipleChoiceItem()
    .setTitle('WhatsApp Renewal Reminder Consent')
    .setHelpText('Kya aap apni membership khatam hone se 3 din pehle WhatsApp pe reminder chahte hain?')
    .setChoiceValues([
      'Yes, send me WhatsApp renewal reminders',
      'No, do not send reminders',
    ])
    .setRequired(true);

  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());

  return {
    formId: form.getId(),
    publicUrl: form.getPublishedUrl(),
    editUrl: form.getEditUrl(),
  };
}

/**
 * Installs an idempotent onFormSubmit trigger bound to the spreadsheet.
 */
function installFormSubmitTrigger_(ss) {
  const existing = ScriptApp.getProjectTriggers();
  const hasTrigger = existing.some((t) => t.getHandlerFunction() === 'handleFormSubmit');
  if (!hasTrigger) {
    ScriptApp.newTrigger('handleFormSubmit')
      .forSpreadsheet(ss)
      .onFormSubmit()
      .create();
  }
}

/**
 * Trigger handler: runs automatically every time a member submits the Google Form.
 * Copies normalized record into `Members` and logs payment in `Payments` (if paid > 0).
 */
function handleFormSubmit(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const named = e && e.namedValues ? e.namedValues : null;
    if (!named) return;

    const getField = (prefix) => {
      const key = Object.keys(named).find((k) => k.toLowerCase().startsWith(prefix.toLowerCase()));
      return key && named[key] ? String(named[key][0]).trim() : '';
    };

    const fullName = getField('Full Name');
    const rawPhone = getField('WhatsApp Number');
    const rawPlan = getField('Membership Plan');
    const rawStartDate = getField('Start Date');
    const rawPayStatus = getField('Payment Status');
    const rawAmountPaid = getField('Amount Paid');
    const paymentMode = getField('Payment Mode') || 'UPI';
    const rawConsent = getField('WhatsApp Renewal Reminder Consent');

    const planName = rawPlan.split('(')[0].trim(); // Extract "Monthly" from "Monthly (₹1500 / 30 days)"
    const consent = rawConsent.toLowerCase().startsWith('yes') ? 'Yes' : 'No';
    const phone = normalizeWhatsAppNumber_(rawPhone, getConfigValue_(ss.getSheetByName(SHEETS.CONFIG), 'Default Country Code') || '91');
    const startDate = rawStartDate ? new Date(rawStartDate) : new Date();
    const planFee = lookupPlanFee_(ss, planName);

    let paidAmount = 0;
    if (rawAmountPaid !== '' && !isNaN(Number(rawAmountPaid))) {
      paidAmount = Number(rawAmountPaid);
    } else if (rawPayStatus.toLowerCase().includes('paid full')) {
      paidAmount = planFee;
    }

    addMemberRecord_(ss, {
      fullName,
      whatsappNumber: phone,
      plan: planName,
      startDate,
      paidAmount,
      paymentMode: paidAmount > 0 ? paymentMode : 'Pending',
      consent,
      notes: 'Registered via QR Form',
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Shared helper to insert a member row and optional payment log.
 */
function addMemberRecord_(ss, data) {
  const membersSheet = ss.getSheetByName(SHEETS.MEMBERS);
  const nextRow = findFirstEmptyMemberRow_(membersSheet);
  const memberId = generateNextMemberId_(membersSheet);
  const now = new Date();
  const startDate = data.startDate instanceof Date && !isNaN(data.startDate)
    ? data.startDate
    : (data.startDate ? new Date(data.startDate) : now);
  const phone = normalizeWhatsAppNumber_(data.whatsappNumber, '91');
  const paidAmount = Number(data.paidAmount) || 0;
  const consent = String(data.consent || 'No').toLowerCase().startsWith('yes') ? 'Yes' : 'No';

  // Columns A..F
  membersSheet.getRange(nextRow, 1, 1, 6).setValues([[
    memberId,
    now,
    data.fullName,
    phone,
    data.plan,
    startDate,
  ]]);

  // Column J (Paid Amount), N (Consent), Q (Notes)
  membersSheet.getRange(nextRow, 10).setValue(paidAmount);
  membersSheet.getRange(nextRow, 14).setValue(consent);
  if (data.notes) {
    membersSheet.getRange(nextRow, 17).setValue(data.notes);
  }

  // Ensure row formulas exist
  applyMemberFormulasForRange_(membersSheet, nextRow, 1);

  // If paid > 0, record transaction in Payments sheet
  if (paidAmount > 0) {
    appendPaymentRecord_(ss, {
      memberId,
      memberName: data.fullName,
      plan: data.plan,
      amount: paidAmount,
      mode: data.paymentMode || 'UPI',
      status: paidAmount >= lookupPlanFee_(ss, data.plan) ? 'Paid' : 'Partial',
      notes: data.notes || 'Initial membership payment',
    });
  }

  return memberId;
}

/**
 * Appends a payment row to the Payments sheet.
 */
function appendPaymentRecord_(ss, p) {
  const paySheet = ss.getSheetByName(SHEETS.PAYMENTS);
  const payId = `PAY-${String(Math.max(1, paySheet.getLastRow())).padStart(4, '0')}`;
  paySheet.appendRow([
    payId,
    new Date(),
    p.memberId,
    p.memberName,
    p.plan,
    Number(p.amount) || 0,
    p.mode || 'UPI',
    p.status || 'Paid',
    p.notes || '',
  ]);
  return payId;
}

/**
 * WEB APP ENDPOINT — GET (used by Owner Dashboard)
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!isAuthorized_(params.token)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: invalid API token' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    return jsonResponse_(buildDashboardPayload_(ss));
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * WEB APP ENDPOINT — POST (markPaid, renewMember, addMember, updateConsent)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    if (!isAuthorized_(body.token)) {
      return jsonResponse_({ ok: false, error: 'Unauthorized: invalid API token' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = body.action || '';

    if (action === 'markPaid') {
      const result = markMemberPaid_(ss, body.memberId, Number(body.amount), body.mode || 'UPI', body.notes || 'Paid via Dashboard');
      return jsonResponse_({ ok: true, result, data: buildDashboardPayload_(ss) });
    }

    if (action === 'renewMember') {
      const result = renewMember_(ss, body);
      return jsonResponse_({ ok: true, result, data: buildDashboardPayload_(ss) });
    }

    if (action === 'addMember') {
      const memberId = addMemberRecord_(ss, body);
      return jsonResponse_({ ok: true, memberId, data: buildDashboardPayload_(ss) });
    }

    if (action === 'updateConsent') {
      const result = updateMemberConsent_(ss, body.memberId, body.consent);
      return jsonResponse_({ ok: true, result, data: buildDashboardPayload_(ss) });
    }

    return jsonResponse_({ ok: false, error: `Unknown action: ${action}` });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function markMemberPaid_(ss, memberId, amount, mode, notes) {
  const sheet = ss.getSheetByName(SHEETS.MEMBERS);
  const rowIndex = findMemberRowById_(sheet, memberId);
  if (rowIndex === -1) throw new Error(`Member not found: ${memberId}`);

  const row = sheet.getRange(rowIndex, 1, 1, 17).getValues()[0];
  const currentPaid = Number(row[9]) || 0;
  const planFee = Number(row[8]) || 0;
  const addAmount = isNaN(amount) || amount <= 0 ? Math.max(0, planFee - currentPaid) : amount;
  const newTotalPaid = currentPaid + addAmount;

  sheet.getRange(rowIndex, 10).setValue(newTotalPaid);

  const payId = appendPaymentRecord_(ss, {
    memberId,
    memberName: row[2],
    plan: row[4],
    amount: addAmount,
    mode,
    status: newTotalPaid >= planFee ? 'Paid' : 'Partial',
    notes,
  });

  return { memberId, addedAmount: addAmount, newTotalPaid, paymentId: payId };
}

function renewMember_(ss, body) {
  const sheet = ss.getSheetByName(SHEETS.MEMBERS);
  const rowIndex = findMemberRowById_(sheet, body.memberId);
  if (rowIndex === -1) throw new Error(`Member not found: ${body.memberId}`);

  const row = sheet.getRange(rowIndex, 1, 1, 17).getValues()[0];
  const plan = body.plan || row[4];
  const startDate = body.startDate ? new Date(body.startDate) : new Date();
  const planFee = lookupPlanFee_(ss, plan);
  const paidAmount = body.paidAmount !== undefined ? Number(body.paidAmount) : planFee;

  sheet.getRange(rowIndex, 5).setValue(plan);
  sheet.getRange(rowIndex, 6).setValue(startDate);
  sheet.getRange(rowIndex, 10).setValue(paidAmount);
  sheet.getRange(rowIndex, 16).clearContent(); // Clear Last Reminder Sent for new cycle
  applyMemberFormulasForRange_(sheet, rowIndex, 1);

  if (paidAmount > 0) {
    appendPaymentRecord_(ss, {
      memberId: body.memberId,
      memberName: row[2],
      plan,
      amount: paidAmount,
      mode: body.mode || 'UPI',
      status: paidAmount >= planFee ? 'Paid' : 'Partial',
      notes: body.notes || 'Membership renewal',
    });
  }
  return { memberId: body.memberId, plan, paidAmount };
}

function updateMemberConsent_(ss, memberId, consent) {
  const sheet = ss.getSheetByName(SHEETS.MEMBERS);
  const rowIndex = findMemberRowById_(sheet, memberId);
  if (rowIndex === -1) throw new Error(`Member not found: ${memberId}`);
  const normalized = String(consent).toLowerCase().startsWith('yes') ? 'Yes' : 'No';
  sheet.getRange(rowIndex, 14).setValue(normalized);
  return { memberId, consent: normalized };
}

/**
 * Builds JSON payload for the Owner Dashboard.
 */
function buildDashboardPayload_(ss) {
  const tz = ss.getSpreadsheetTimeZone() || 'Asia/Kolkata';
  const fmtDate = (v) => (v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : (v ? String(v) : ''));
  const fmtDateTime = (v) => (v instanceof Date && !isNaN(v) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm') : (v ? String(v) : ''));

  const configSheet = ss.getSheetByName(SHEETS.CONFIG);
  const plansSheet = ss.getSheetByName(SHEETS.PLANS);
  const membersSheet = ss.getSheetByName(SHEETS.MEMBERS);
  const paymentsSheet = ss.getSheetByName(SHEETS.PAYMENTS);
  const logsSheet = ss.getSheetByName(SHEETS.LOGS);

  const plans = plansSheet.getDataRange().getValues().slice(1)
    .filter((r) => r[0])
    .map((r) => ({ name: String(r[0]), durationDays: Number(r[1]) || 30, fee: Number(r[2]) || 0, description: String(r[3] || '') }));

  const memberRows = membersSheet.getDataRange().getValues().slice(1).filter((r) => r[0]);
  const members = memberRows.map((r) => ({
    memberId: String(r[0]),
    joinedAt: fmtDateTime(r[1]),
    fullName: String(r[2]),
    whatsappNumber: String(r[3]),
    plan: String(r[4]),
    startDate: fmtDate(r[5]),
    expiryDate: fmtDate(r[6]),
    daysLeft: r[7] === '' ? null : Number(r[7]),
    planFee: Number(r[8]) || 0,
    paidAmount: Number(r[9]) || 0,
    feeStatus: String(r[10] || 'Pending'),
    balanceDue: Number(r[11]) || 0,
    membershipStatus: String(r[12] || 'Active'),
    reminderConsent: String(r[13] || 'No'),
    eligibleForReminder: String(r[14] || 'NO'),
    lastReminderSent: fmtDateTime(r[15]),
    notes: String(r[16] || ''),
  }));

  const payments = paymentsSheet.getDataRange().getValues().slice(1)
    .filter((r) => r[0])
    .map((r) => ({
      paymentId: String(r[0]),
      paymentDate: fmtDateTime(r[1]),
      memberId: String(r[2]),
      memberName: String(r[3]),
      plan: String(r[4]),
      amount: Number(r[5]) || 0,
      mode: String(r[6]),
      status: String(r[7]),
      notes: String(r[8] || ''),
    }))
    .reverse();

  const reminderLogs = logsSheet.getDataRange().getValues().slice(1)
    .filter((r) => r[0])
    .map((r) => ({
      timestamp: fmtDateTime(r[0]),
      memberId: String(r[1]),
      memberName: String(r[2]),
      whatsappNumber: String(r[3]),
      plan: String(r[4]),
      expiryDate: fmtDate(r[5]),
      status: String(r[6]),
      detail: String(r[7] || ''),
      channel: String(r[8] || 'WhatsApp'),
    }))
    .reverse();

  const stats = {
    totalMembers: members.length,
    activeMembers: members.filter((m) => m.membershipStatus === 'Active' || m.membershipStatus === 'Expiring Soon').length,
    expiringSoon: members.filter((m) => m.membershipStatus === 'Expiring Soon').length,
    expiredMembers: members.filter((m) => m.membershipStatus === 'Expired').length,
    pendingFeesCount: members.filter((m) => m.balanceDue > 0).length,
    pendingFeesAmount: members.reduce((sum, m) => sum + m.balanceDue, 0),
    totalRevenue: payments.reduce((sum, p) => sum + p.amount, 0),
    optedInMembers: members.filter((m) => m.reminderConsent.toLowerCase() === 'yes').length,
    remindersSent: reminderLogs.filter((l) => l.status.toUpperCase() === 'SENT').length,
  };

  return {
    ok: true,
    generatedAt: fmtDateTime(new Date()),
    config: {
      gymName: getConfigValue_(configSheet, 'Gym Name') || 'Gym',
      currency: getConfigValue_(configSheet, 'Currency') || 'INR',
      reminderDays: Number(getConfigValue_(configSheet, 'Reminder Days Before Expiry')) || 3,
      formUrl: getConfigValue_(configSheet, 'Form Public URL') || '',
    },
    stats,
    plans,
    members,
    payments,
    reminderLogs,
  };
}

/**
 * Seeds realistic sample members for testing Sheet formulas & n8n.
 */
function seedDemoMembers() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const today = new Date();
  const daysFromNow = (offset) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);

  const demo = [
    { fullName: 'Aarav Sharma', whatsappNumber: '9876543210', plan: 'Monthly', startDate: daysFromNow(-27), paidAmount: 1500, paymentMode: 'UPI', consent: 'Yes', notes: 'Demo: Expiring in 3 days (Eligible!)' },
    { fullName: 'Priya Verma', whatsappNumber: '9876543211', plan: 'Quarterly', startDate: daysFromNow(-87), paidAmount: 4000, paymentMode: 'UPI', consent: 'Yes', notes: 'Demo: Expiring in 3 days (Eligible!)' },
    { fullName: 'Rohan Patel', whatsappNumber: '9876543212', plan: 'Monthly', startDate: daysFromNow(-27), paidAmount: 1500, paymentMode: 'Cash', consent: 'No', notes: 'Demo: Expiring in 3 days (NOT opted-in)' },
    { fullName: 'Neha Singh', whatsappNumber: '9876543213', plan: 'Half-Yearly', startDate: daysFromNow(-40), paidAmount: 4000, paymentMode: 'UPI', consent: 'Yes', notes: 'Demo: Partial fee pending' },
    { fullName: 'Kabir Mehta', whatsappNumber: '9876543214', plan: 'Monthly', startDate: daysFromNow(-35), paidAmount: 0, paymentMode: 'Pending', consent: 'Yes', notes: 'Demo: Expired + Pending fee' },
    { fullName: 'Ananya Gupta', whatsappNumber: '9876543215', plan: 'Yearly', startDate: daysFromNow(-10), paidAmount: 14000, paymentMode: 'Card', consent: 'Yes', notes: 'Demo: Active Yearly member' },
  ];

  demo.forEach((m) => addMemberRecord_(ss, m));
  SpreadsheetApp.getUi().alert('6 Demo Members added! Check Members, Payments, and Dashboard tabs.');
}

/**
 * Menu dialog to copy the Form URL for QR code printing.
 */
function showFormLinksDialog() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfg = ss.getSheetByName(SHEETS.CONFIG);
  const pub = getConfigValue_(cfg, 'Form Public URL') || '(Run Setup first)';
  const edit = getConfigValue_(cfg, 'Form Edit URL') || '(Run Setup first)';
  const html = HtmlService.createHtmlOutput(
    `<div style="font-family:sans-serif;padding:12px;">
      <h3 style="margin-top:0;">Reception QR Form Links</h3>
      <p><strong>Public Form URL (Paste into QR Poster):</strong><br><a href="${pub}" target="_blank">${pub}</a></p>
      <p><strong>Edit Form URL:</strong><br><a href="${edit}" target="_blank">${edit}</a></p>
      <p style="font-size:12px;color:#555;">Google Sheet ID for n8n: <code>${ss.getId()}</code></p>
    </div>`
  ).setWidth(460).setHeight(210);
  SpreadsheetApp.getUi().showModalDialog(html, 'Gym Form & n8n IDs');
}

/**
 * Menu action to preview who will get a WhatsApp reminder today.
 */
function previewExpiringMembers() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const payload = buildDashboardPayload_(ss);
  const queue = payload.members.filter((m) => m.eligibleForReminder === 'YES');
  if (queue.length === 0) {
    SpreadsheetApp.getUi().alert('No opted-in members are expiring in 0–3 days.');
    return;
  }
  const lines = queue.map((m) => `• ${m.memberId} — ${m.fullName} (${m.whatsappNumber}) | ${m.plan} | Expiry: ${m.expiryDate} (${m.daysLeft}d left)`);
  SpreadsheetApp.getUi().alert('Eligible for WhatsApp Reminder', lines.join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

/**
 * Menu action to set optional API token for securing the Web App URL.
 */
function promptSetApiToken() {
  const ui = SpreadsheetApp.getUi();
  const resp = ui.prompt(
    'Set Dashboard API Token (Optional)',
    'Enter a secret password/token to protect your Web App JSON endpoint (leave blank to disable):',
    ui.ButtonSet.OK_CANCEL
  );
  if (resp.getSelectedButton() === ui.Button.OK) {
    const val = resp.getResponseText().trim();
    const props = PropertiesService.getScriptProperties();
    if (val) {
      props.setProperty('DASHBOARD_API_TOKEN', val);
      ui.alert('API Token saved! Enter the same token in Dashboard -> Connect Google Sheet.');
    } else {
      props.deleteProperty('DASHBOARD_API_TOKEN');
      ui.alert('API Token cleared (endpoint is now open to anyone with the URL).');
    }
  }
}

/* ============================================================================
 * INTERNAL HELPERS
 * ============================================================================ */

function isAuthorized_(providedToken) {
  const expected = PropertiesService.getScriptProperties().getProperty('DASHBOARD_API_TOKEN');
  if (!expected) return true;
  return String(providedToken || '') === String(expected);
}

function normalizeWhatsAppNumber_(raw, defaultCountryCode) {
  let digits = String(raw || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  if (digits.length === 10) digits = String(defaultCountryCode || '91') + digits;
  return digits;
}

function lookupPlanFee_(ss, planName) {
  const sheet = ss.getSheetByName(SHEETS.PLANS);
  const rows = sheet.getDataRange().getValues().slice(1);
  const match = rows.find((r) => String(r[0]).trim().toLowerCase() === String(planName).trim().toLowerCase());
  return match ? Number(match[2]) || 0 : 0;
}

function findFirstEmptyMemberRow_(sheet) {
  const colA = sheet.getRange('A2:A500').getValues();
  for (let i = 0; i < colA.length; i++) {
    if (!colA[i][0]) return i + 2;
  }
  return sheet.getLastRow() + 1;
}

function generateNextMemberId_(sheet) {
  const colA = sheet.getRange('A2:A500').getValues().flat().filter(Boolean);
  let maxNum = 0;
  colA.forEach((id) => {
    const m = String(id).match(/(\d+)$/);
    if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
  });
  return `GYM-${String(maxNum + 1).padStart(3, '0')}`;
}

function findMemberRowById_(sheet, memberId) {
  const colA = sheet.getRange('A2:A500').getValues();
  for (let i = 0; i < colA.length; i++) {
    if (String(colA[i][0]).trim() === String(memberId).trim()) return i + 2;
  }
  return -1;
}

function getConfigValue_(sheet, key) {
  if (!sheet) return '';
  const rows = sheet.getDataRange().getValues();
  const match = rows.find((r) => String(r[0]).trim() === key);
  return match ? String(match[1] || '').trim() : '';
}

function setConfigValue_(sheet, key, value) {
  const rows = sheet.getDataRange().getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value, '']);
}

function styleHeaderRow_(sheet, numCols, bgColor) {
  styleHeaderRowRange_(sheet.getRange(1, 1, 1, numCols), bgColor);
}

function styleHeaderRowRange_(range, bgColor) {
  range
    .setBackground(bgColor)
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setFontSize(10)
    .setVerticalAlignment('middle');
}

function buildTextRule_(range, text, bg, fg) {
  return SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(text)
    .setBackground(bg)
    .setFontColor(fg)
    .setBold(true)
    .setRanges([range])
    .build();
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
