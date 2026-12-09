/**
 * Whitelist backend for all six collection sites: applications, Discord login, saved progress.
 *
 * Tabs it creates on its own:
 *   <Collection name>  one row per application. Fill in the "Status" column (dropdown) to tell players
 *                      where they stand: Whitelisted, Waitlist or Not selected. Blank shows "Under review".
 *   Progress           one row per Discord account and site: game passed, chosen piece, form draft.
 *                      Players never see each other's rows; you don't need to touch this tab.
 *
 * Discord login: the site gets a short-lived Discord token in the browser and sends it here once.
 * This script asks Discord who it belongs to, then hands back its own signed session (90 days),
 * so the Discord name on an application can't be typed in by someone else. Tokens are never stored.
 * Setup steps are in SETUP.md.
 */
const HEADERS = ['Time', 'Wallet', 'X', 'Discord', 'Answer', 'Piece', 'Piece ID', 'Traits', 'Page', 'Discord ID', 'Status'];
const STATUSES = ['Under review', 'Whitelisted', 'Waitlist', 'Not selected'];
// true: applications must come from a Discord-connected player. Set to false only if you don't set up Discord login.
const REQUIRE_DISCORD = true;
const SESSION_DAYS = 90;
const PROGRESS_TAB = 'Progress', CHUNK = 45000, CHUNKS = 6; // a sheet cell holds 50k characters; pictures can be ~70k

function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return reply({ ok: false, error: 'Bad request.' }); }
  try {
    if (d.action === 'login') return reply(login(d));
    if (d.action === 'me') return reply(me(d));
    if (d.action === 'save') return reply(save(d));
    return reply(apply(d));
  } catch (err) {
    if (err && err.public) return reply({ ok: false, error: err.message, code: err.code || '' });
    console.error(err);
    return reply({ ok: false, error: 'Could not save, try again.' });
  }
}

function doGet() { return reply({ ok: true, status: 'whitelist endpoint running' }); }

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail(message, code) { const e = new Error(message); e.public = true; e.code = code; return e; }
const clean = (v, max) => String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").slice(0, max);
const plain = (v) => String(v == null ? '' : v).replace(/^'/, '');
const slugOf = (d) => String(d.slug || '').replace(/[^a-z0-9-]/g, '').slice(0, 40);

// ---------- Discord ----------
function discordGet(token, path) {
  const res = UrlFetchApp.fetch('https://discord.com/api/v10' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return { status: res.getResponseCode(), body: (() => { try { return JSON.parse(res.getContentText()); } catch (e) { return {}; } })() };
}

function login(d) {
  const token = String(d.token || '');
  if (!/^[\w.-]{20,200}$/.test(token)) throw fail('Discord login failed, try again.', 'discord_reauth');
  const r = discordGet(token, '/users/@me');
  if (r.status === 401) throw fail('Discord login expired, connect again.', 'discord_reauth');
  if (r.status === 429) throw fail('Discord is busy, try again in a minute.', 'discord_busy');
  if (r.status !== 200 || !r.body.id) throw fail('Could not reach Discord, try again.', 'discord_busy');
  const u = r.body;
  const user = { id: String(u.id), username: String(u.username || ''), name: String(u.global_name || u.username || ''), avatar: String(u.avatar || '') };
  // optional: is this player in the collection's Discord server? (needs the guilds.members.read scope)
  let member = null;
  if (/^\d{15,22}$/.test(String(d.server || ''))) {
    const m = discordGet(token, '/users/@me/guilds/' + d.server + '/member');
    member = m.status === 200 ? true : (m.status === 404 || m.status === 403) ? false : null;
  }
  const exp = Date.now() + SESSION_DAYS * 86400000;
  const payload = [user.id, exp, b64(user.username), b64(user.name), user.avatar].join('.');
  const session = payload + '.' + sign(payload);
  return Object.assign({ ok: true, session: session, user: user, member: member }, standing(user, slugOf(d)));
}

/** Checks the signed session; returns the Discord user it was issued to. */
function verify(session) {
  const parts = String(session || '').split('.');
  if (parts.length !== 6) throw fail('Please connect Discord again.', 'discord_reauth');
  const sig = parts.pop(), payload = parts.join('.');
  if (sign(payload) !== sig || Number(parts[1]) < Date.now()) throw fail('Please connect Discord again.', 'discord_reauth');
  return { id: parts[0], username: unb64(parts[2]), name: unb64(parts[3]), avatar: parts[4] };
}

function me(d) {
  const user = verify(d.session);
  return Object.assign({ ok: true, user: user }, standing(user, slugOf(d)));
}

function secret() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SESSION_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SESSION_SECRET', s); }
  return s;
}
function sign(text) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret())).replace(/=+$/, ''); }
function b64(s) { return Utilities.base64EncodeWebSafe(s, Utilities.Charset.UTF_8).replace(/=+$/, ''); }
function unb64(s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))).getDataAsString('UTF-8'); }

// ---------- where a player stands on one site: their application and saved progress ----------
function standing(user, slug) {
  if (!slug) return {};
  return { application: findApplication(user.id, slug), progress: loadProgress(user.id, slug) };
}

function tabFor(slug) {
  // tabs are named after the collection; the first application from a site records which tab is its own
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const name = props.getProperty('TAB_' + slug);
  return name ? ss.getSheetByName(name) : null;
}

function findApplication(id, slug) {
  const sh = tabFor(slug);
  if (!sh || sh.getLastRow() < 2) return null;
  const col = HEADERS.indexOf('Discord ID') + 1;
  const hit = sh.getRange(2, col, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  if (!hit) return null;
  const row = sh.getRange(hit.getRow(), 1, 1, HEADERS.length).getValues()[0];
  const status = plain(row[HEADERS.indexOf('Status')]).trim();
  return {
    at: row[0] instanceof Date ? row[0].toISOString() : String(row[0]),
    wallet: plain(row[1]), x: plain(row[2]), piece: plain(row[5]),
    status: STATUSES.indexOf(status) > 0 ? status : 'Under review'
  };
}

function progressSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(PROGRESS_TAB);
  if (!sh) {
    sh = ss.insertSheet(PROGRESS_TAB);
    const head = ['Key', 'Discord ID', 'Site', 'Updated'].concat(Array.from({ length: CHUNKS }, (_, i) => 'Data ' + (i + 1)));
    sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  }
  return sh;
}

function loadProgress(id, slug) {
  const sh = progressSheet();
  if (sh.getLastRow() < 2) return null;
  const hit = sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id + ':' + slug).matchEntireCell(true).findNext();
  if (!hit) return null;
  const row = sh.getRange(hit.getRow(), 5, 1, CHUNKS).getValues()[0];
  try { return JSON.parse(row.join('')); } catch (e) { return null; }
}

function save(d) {
  const user = verify(d.session), slug = slugOf(d);
  if (!slug) throw fail('Bad request.');
  const text = JSON.stringify(d.progress || {});
  if (text.length > CHUNK * CHUNKS) throw fail('Too much to save.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = progressSheet(), key = user.id + ':' + slug;
    const cells = [key, "'" + user.id, slug, new Date()].concat(Array.from({ length: CHUNKS }, (_, i) => text.slice(i * CHUNK, (i + 1) * CHUNK)));
    const hit = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(key).matchEntireCell(true).findNext() : null;
    if (hit) sh.getRange(hit.getRow(), 1, 1, cells.length).setValues([cells]);
    else sh.appendRow(cells);
  } finally { lock.releaseLock(); }
  return { ok: true };
}

// ---------- applications ----------
function apply(d) {
  const user = d.session ? verify(d.session) : null;
  if (REQUIRE_DISCORD && !user) throw fail('Connect Discord first.', 'discord_reauth');
  const slug = slugOf(d);
  const tabName = clean(d.collection || slug || 'Applications', 60).replace(/[\[\]\*\/\\\?:]/g, '') || 'Applications';
  const wallet = String(d.wallet || '').trim(), x = String(d.x || '').trim().replace(/^@/, '');
  const discord = user ? user.username : String(d.discord || '').trim();
  if (!/^[A-Za-z0-9:._-]{20,120}$/.test(wallet)) throw fail('That wallet address looks wrong.');
  if (!/^[A-Za-z0-9_]{1,15}$/.test(x)) throw fail('That X handle looks wrong.');
  if (!/^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(discord)) throw fail('That Discord username looks wrong.');
  if (String(d.answer || '').trim().length < 10) throw fail('Answer is too short.');

  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(tabName);
    if (!sh) {
      sh = ss.insertSheet(tabName); sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sh.getRange(2, HEADERS.length, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
    }
    if (slug) PropertiesService.getScriptProperties().setProperty('TAB_' + slug, tabName);
    const last = sh.getLastRow();
    if (last > 1) {
      const rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
      const w = wallet.toLowerCase(), h = x.toLowerCase();
      for (const r of rows) {
        if (user && plain(r[9]) === user.id) throw fail('This Discord account already applied.', 'already_applied');
        if (plain(r[1]).toLowerCase() === w) throw fail('This wallet already applied.');
        if (plain(r[2]).toLowerCase() === h) throw fail('This X handle already applied.');
      }
    }
    sh.appendRow([new Date(), clean(wallet, 120), clean(x, 20), clean(discord, 40), clean(d.answer, 500),
      clean(d.piece, 80), clean(d.pieceId, 80), clean(d.traits, 2000), clean(d.page, 200), user ? "'" + user.id : '', 'Under review']);
  } finally { lock.releaseLock(); }
  return { ok: true, application: user ? findApplication(user.id, slug) : null };
}
