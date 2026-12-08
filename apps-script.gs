/**
 * Whitelist applications -> Google Sheet.
 * One script serves every collection site: each collection gets its own tab,
 * created automatically on its first application.
 * Setup steps are in SETUP.md.
 */
const HEADERS = ['Time', 'Wallet', 'X', 'Discord', 'Answer', 'Piece', 'Piece ID', 'Traits', 'Page'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const clean = (v, max) => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, max);
    const tabName = clean(d.collection || d.slug || 'Applications', 60).replace(/[\[\]\*\/\\\?:]/g, '') || 'Applications';
    const wallet = String(d.wallet || '').trim(), x = String(d.x || '').trim().replace(/^@/, ''), discord = String(d.discord || '').trim();
    if (!/^[A-Za-z0-9:._-]{20,120}$/.test(wallet)) return reply({ ok: false, error: 'That wallet address looks wrong.' });
    if (!/^[A-Za-z0-9_]{1,15}$/.test(x)) return reply({ ok: false, error: 'That X handle looks wrong.' });
    if (!/^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(discord)) return reply({ ok: false, error: 'That Discord username looks wrong.' });
    if (String(d.answer || '').trim().length < 10) return reply({ ok: false, error: 'Answer is too short.' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(tabName);
    if (!sh) { sh = ss.insertSheet(tabName); sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold'); }

    const last = sh.getLastRow();
    if (last > 1) {
      const rows = sh.getRange(2, 2, last - 1, 2).getValues();
      const w = wallet.toLowerCase(), h = x.toLowerCase();
      for (const [rw, rx] of rows) {
        if (String(rw).replace(/^'/, '').toLowerCase() === w) return reply({ ok: false, error: 'This wallet already applied.' });
        if (String(rx).replace(/^'/, '').toLowerCase() === h) return reply({ ok: false, error: 'This X handle already applied.' });
      }
    }
    sh.appendRow([new Date(), clean(wallet, 120), clean(x, 20), clean(discord, 40), clean(d.answer, 500),
      clean(d.piece, 80), clean(d.pieceId, 80), clean(d.traits, 2000), clean(d.page, 200)]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'Could not save, try again.' });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function doGet() { return reply({ ok: true, status: 'whitelist endpoint running' }); }

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
