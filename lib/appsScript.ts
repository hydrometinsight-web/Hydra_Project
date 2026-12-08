// Google Apps Script that keeps the approval sheet and the site in sync.
// Shown in the admin (Approval queue → Connect the sheet). The token is never stored in the script code.
export const APPROVAL_SYNC_SCRIPT = String.raw`/**
 * HydroMetInsight approval-sheet sync
 * 1. Extensions → Apps Script, paste this file, save, reload the sheet.
 * 2. Menu HydroMetInsight → Set sync token (paste the token from the admin panel).
 * 3. Menu HydroMetInsight → Start auto-sync (approve the Google permission prompt).
 * The sheet then syncs every 15 minutes. "Sync now" syncs right away.
 */
const SITE = 'https://www.hydrometinsight.com';
const SHEET_NAME = 'Haberler';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('HydroMetInsight')
    .addItem('Set sync token', 'setToken')
    .addItem('Start auto-sync (every 15 min)', 'installTrigger')
    .addItem('Sync now', 'syncNow')
    .addToUi();
}

function syncNow() {
  syncApprovals();
  SpreadsheetApp.getActive().toast('Synced with hydrometinsight.com');
}

function setToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('HydroMetInsight', 'Paste the sync token from Admin → Approval queue:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() === ui.Button.OK && r.getResponseText().trim()) {
    PropertiesService.getScriptProperties().setProperty('HMI_TOKEN', r.getResponseText().trim());
    ui.alert('Token saved.');
  }
}

function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncApprovals') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncApprovals').timeBased().everyMinutes(15).create();
  syncNow();
}

function syncApprovals() {
  const token = PropertiesService.getScriptProperties().getProperty('HMI_TOKEN');
  if (!token) throw new Error('Run setToken first.');
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  const values = sh.getDataRange().getValues();
  const head = values[0].map(String);
  const c = function (name) { return head.indexOf(name); };
  const I = { id: c('ID'), date: c('Tarih'), title: c('Başlık'), src: c('Kaynak'), sum: c('Özet'), cat: c('Kategori'),
    imp: c('Önem (1-3)'), ok: c('Onay'), st: c('Durum'), link: c('Taslak / yayın linki'), note: c('Not') };
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const rows = [];
  for (let r = 1; r < values.length; r++) {
    const v = values[r];
    if (!/^H-\d{8}-\d{2}$/.test(String(v[I.id]))) continue;
    const d = v[I.date];
    rows.push({ _row: r + 1, code: String(v[I.id]),
      date: d instanceof Date ? Utilities.formatDate(d, tz, 'dd.MM.yyyy') : String(d),
      title: String(v[I.title]), source: String(v[I.src]), summary: String(v[I.sum]), category: String(v[I.cat]),
      importance: v[I.imp], approval: String(v[I.ok]), status: String(v[I.st]), link: String(v[I.link]), note: String(v[I.note]) });
  }
  const payload = rows.map(function (x) { const y = Object.assign({}, x); delete y._row; return y; });
  const res = UrlFetchApp.fetch(SITE + '/api/sync/approvals', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token }, payload: JSON.stringify({ rows: payload }) });
  if (res.getResponseCode() !== 200) throw new Error('Sync failed: ' + res.getResponseCode() + ' ' + res.getContentText());
  const statuses = JSON.parse(res.getContentText()).statuses || {};
  rows.forEach(function (r) {
    const s = statuses[r.code];
    if (!s) return;
    // Only write when the site knows more; richer notes like "Yayında (LinkedIn ...)" are kept.
    if (s.status && r.status.indexOf(s.status) !== 0) {
      const note = r.status.match(/\s*\(.*\)\s*$/); // keep "(LinkedIn ...)" notes
      sh.getRange(r._row, I.st + 1).setValue(s.status + (note ? ' ' + note[0].trim() : ''));
    }
    if (s.link && r.link !== s.link) sh.getRange(r._row, I.link + 1).setValue(s.link);
  });
}
`
