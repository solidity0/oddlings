/**
 * Whitelist backend for all six collection sites: applications, Discord login, requirements, saved progress.
 *
 * Tabs it creates on its own:
 *   <Collection name>  one row per application. Fill in the "Status" column (dropdown) to tell applicants
 *                      where they stand: GTD, FCFS, Waitlist or Not selected. New rows start as "Under review".
 *   Progress           one row per Discord account and site (game progress, X tasks, form draft), plus which
 *                      X account each Discord account linked. You don't need to touch this tab.
 *
 * Logins, both turned into this script's own signed session (90 days), so nobody can apply as someone else:
 *   Game sites (Oddlings, GRIMKIN): Discord. The site gets a short-lived Discord token in the browser and sends it
 *     here; this script asks Discord who it belongs to. Tokens are only used for the request, never stored.
 *   Application sites (Freqlets, Glyphs, AfterBots, Ink Pups): X. The applicant posts a one-time code from their
 *     X account and this script reads the post back through X's public embed (no X API key needed).
 *
 * Requirements (application sites) come from each site's own config.js, which this script reads from the live
 * site, so editing config.js is all it takes and nobody can skip a check from their browser:
 *   X account            -> proven by the code post (this is also their login)
 *   follow / like / repost -> X has no free way to check these, so the site records that the buttons were used
 * Discord checks (account age, server membership, roles) are built in for later; they only run for Discord logins.
 * Setup steps are in SETUP.md.
 */
const HEADERS = ['Time', 'Wallet', 'X', 'Discord', 'Answer', 'Piece', 'Piece ID', 'Traits', 'Page', 'Account ID', 'X verified', 'Tasks', 'Status', 'Game progress'];
const STATUSES = ['Under review', 'GTD', 'FCFS', 'Waitlist', 'Not selected', 'Whitelisted'];
// true: applications must come from a logged-in applicant (Discord on the game sites, verified X on the others).
// Set to false only if you don't set up Discord login for the game sites.
const REQUIRE_LOGIN = true;
// where the sites live; each site's settings are read from SITE_BASE + slug + '/config.js'
const SITE_BASE = 'https://solidity0.github.io/';
const SESSION_DAYS = 90;
const PROGRESS_TAB = 'Progress', CHUNK = 45000, CHUNKS = 6; // a sheet cell holds 50k characters; pictures can be ~70k

function doPost(e) {
  let d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return reply({ ok: false, error: 'Bad request.' }); }
  try {
    if (d.action === 'login') return reply(login(d));
    if (d.action === 'me') return reply(me(d));
    if (d.action === 'save') return reply(save(d));
    if (d.action === 'check') return reply(check(d));
    if (d.action === 'xcode') return reply(xcode(d));
    if (d.action === 'xverify') return reply(xverify(d));
    if (d.action === 'wallet') return reply(changeWallet(d));
    if (d.action === 'piece') return reply(changePiece(d));
    if (d.action === 'charpost') return reply(charPost(d));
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

// ---------- each site's settings, read from its live config.js (cached 10 minutes) ----------
function siteConfig(slug) {
  if (!slug) return {};
  const cache = CacheService.getScriptCache(), hit = cache.get('cfg_' + slug);
  if (hit) return JSON.parse(hit);
  const res = UrlFetchApp.fetch(SITE_BASE + slug + '/config.js?t=' + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw fail('Could not load this site’s settings, try again.');
  // config.js is the site owner's own file: it only sets window.SITE
  const conf = new Function('window', res.getContentText() + '\n;return window.SITE || {};')({}) || {};
  cache.put('cfg_' + slug, JSON.stringify(conf), 600);
  return conf;
}

// ---------- Discord ----------
function discordGet(token, path) {
  const res = UrlFetchApp.fetch('https://discord.com/api/v10' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return { status: res.getResponseCode(), body: (() => { try { return JSON.parse(res.getContentText()); } catch (e) { return {}; } })() };
}
const validToken = (t) => /^[\w.-]{20,200}$/.test(String(t || ''));
const ageDays = (id) => (Date.now() - (Number(BigInt(id) >> BigInt(22)) + 1420070400000)) / 86400000;

/** Is the token's owner in the server, past the rules screen, and holding one of the roles? */
function memberCheck(token, conf) {
  const ids = (conf.discordRoles || []).map((r) => String(r).split(':')[0].trim()).filter(Boolean);
  const m = discordGet(token, '/users/@me/guilds/' + conf.discordServerId + '/member');
  if (m.status === 401) throw fail('Reconnect Discord so we can check your server membership.', 'discord_token');
  if (m.status === 404 || m.status === 403) return { member: false, pending: false, role: false };
  if (m.status !== 200) throw fail('Discord is busy, try again in a minute.', 'discord_busy');
  const roles = m.body.roles || [];
  return { member: true, pending: !!m.body.pending, role: !ids.length || ids.some((id) => roles.indexOf(id) >= 0) };
}

function login(d) {
  const token = String(d.token || '');
  if (!validToken(token)) throw fail('Discord login failed, try again.', 'discord_reauth');
  const r = discordGet(token, '/users/@me');
  if (r.status === 401) throw fail('Discord login expired, connect again.', 'discord_reauth');
  if (r.status === 429) throw fail('Discord is busy, try again in a minute.', 'discord_busy');
  if (r.status !== 200 || !r.body.id) throw fail('Could not reach Discord, try again.', 'discord_busy');
  const u = r.body;
  const user = { id: String(u.id), username: String(u.username || ''), name: String(u.global_name || u.username || ''), avatar: String(u.avatar || '') };
  let member = null;
  if (/^\d{15,22}$/.test(String(d.server || ''))) {
    const m = discordGet(token, '/users/@me/guilds/' + d.server + '/member');
    member = m.status === 200 ? true : (m.status === 404 || m.status === 403) ? false : null;
  }
  return Object.assign({ ok: true, session: issue(user), user: user, member: member }, standing(user, slugOf(d)));
}

function issue(user) {
  const payload = [user.id, Date.now() + SESSION_DAYS * 86400000, b64(user.username), b64(user.name), b64(user.avatar || '')].concat(user.site ? [b64(user.site)] : []).join('.');
  return payload + '.' + sign(payload);
}

/** Checks the signed session; returns the Discord user it was issued to. */
function verify(session, slug) {
  const parts = String(session || '').split('.');
  if (parts.length !== 6 && parts.length !== 7) throw fail('Please log in again.', 'discord_reauth');
  const sig = parts.pop(), payload = parts.join('.');
  if (sign(payload) !== sig || Number(parts[1]) < Date.now()) throw fail('Please log in again.', 'discord_reauth');
  // an X sign-in only counts on the site it was made for
  if (parts.length === 7 && slug && unb64(parts[5]) !== slug) throw fail('Please sign in again.', 'discord_reauth');
  return { id: parts[0], username: unb64(parts[2]), name: unb64(parts[3]), avatar: parts[4] ? unb64(parts[4]) : '' };
}

function me(d) {
  const user = verify(d.session, slugOf(d));
  return Object.assign({ ok: true, user: user }, standing(user, slugOf(d)));
}

/** Live requirement check for the checklist: account age, membership, rules screening, roles. */
function check(d) {
  const user = verify(d.session, slugOf(d)), conf = siteConfig(slugOf(d));
  if (isX(user)) return { ok: true };
  const out = { ok: true, ageDays: Math.floor(ageDays(user.id)) };
  if (conf.discordServerId) {
    if (!validToken(d.token)) throw fail('Reconnect Discord so we can check.', 'discord_reauth');
    Object.assign(out, memberCheck(d.token, conf));
  }
  return out;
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

// ---------- X login, like Raffix: post a one-time code, we read it back through X's public embed ----------
const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/;
const TWEET_RE = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})(?:[/?#].*)?$/i;
const isX = (user) => String(user.id).indexOf('x-') === 0;

/** The same handle always gets the same code, so nothing has to be stored. Only its owner can post it. */
// every site has its own code (and prefix), so a post only signs someone in on that collection's site
function codeFor(handle, slug) {
  const raw = Utilities.computeHmacSha256Signature('x:' + slug + ':' + handle.toLowerCase(), secret());
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return String(slug).replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() + '-' + raw.slice(0, 6).map((b) => abc[(b + 256) % 32]).join('');
}

function xcode(d) {
  const h = String(d.handle || '').replace(/^@/, '');
  if (!HANDLE_RE.test(h)) throw fail('That X handle looks wrong.');
  return { ok: true, code: codeFor(h, slugOf(d)) };
}

/** Checks the code post and logs the applicant in as that X account. */
function xverify(d) {
  const h = String(d.handle || '').replace(/^@/, '');
  if (!HANDLE_RE.test(h)) throw fail('That X handle looks wrong.');
  const t = String(d.url || '').trim().match(TWEET_RE);
  if (!t) throw fail('Paste the full link to your post, like https://x.com/you/status/123…');
  const res = UrlFetchApp.fetch('https://publish.twitter.com/oembed?omit_script=true&dnt=true&url=' +
    encodeURIComponent('https://twitter.com/' + t[1] + '/status/' + t[2]), { muteHttpExceptions: true });
  if (res.getResponseCode() === 404) throw fail('Post not found. Make sure it’s public and not deleted.');
  if (res.getResponseCode() !== 200) throw fail('Could not reach X to check the post. Try again in a minute.');
  const data = JSON.parse(res.getContentText() || '{}');
  const author = String(data.author_url || '').replace(/\/+$/, '').split('/').pop() || '';
  if (author.toLowerCase() !== h.toLowerCase()) throw fail('That post was made by @' + (author || '?') + ', not @' + h + '.');
  const code = codeFor(author, slugOf(d));
  if (String(data.html || '').indexOf(code) < 0) throw fail('The post doesn’t contain your code ' + code + '.');
  // the account's picture and age come from X's public post data (the same data X's own embeds use, no API key).
  // X doesn't share follower counts this way, so there is no follower check.
  const prof = xProfile(t[2], author);
  const conf = siteConfig(slugOf(d));
  const min = conf.minXAgeDays == null ? 30 : Number(conf.minXAgeDays) || 0;
  if (prof.days != null && min > 0 && prof.days < min)
    throw fail('Your X account must be at least ' + min + ' days old to apply (yours: ' + prof.days + ').', 'x_too_new');
  const user = { id: 'x-' + author.toLowerCase(), username: author, name: '@' + author, avatar: prof.avatar, site: slugOf(d) };
  return Object.assign({ ok: true, handle: author, session: issue(user), user: Object.assign({ ageDays: prof.days, old: prof.old }, user), minAge: min },
    standing(user, slugOf(d)));
}

/** Picture and account age of the post's author. Unknown values come back empty rather than failing the login. */
function xProfile(tweetId, author) {
  const out = { avatar: '', days: null, old: false };
  try {
    const token = ((Number(tweetId) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '');
    const res = UrlFetchApp.fetch('https://cdn.syndication.twimg.com/tweet-result?id=' + tweetId + '&token=' + token,
      { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.getResponseCode() !== 200) return out;
    const u = (JSON.parse(res.getContentText() || '{}').user) || {};
    if (String(u.screen_name || '').toLowerCase() !== author.toLowerCase()) return out;
    out.avatar = String(u.profile_image_url_https || '').replace('_normal.', '_bigger.');
    const id = BigInt(String(u.id_str || '0'));
    // account IDs since 2013 carry their creation time; older accounts have short IDs and are years old anyway
    if (id > BigInt("1000000000000000")) out.days = Math.floor((Date.now() - Number((id >> BigInt(22)) + BigInt("1288834974657"))) / 86400000);
    else if (id > BigInt(0)) out.old = true;
  } catch (e) { /* keep the login working without the extras */ }
  return out;
}

// ---------- where an applicant stands on one site ----------
function standing(user, slug) {
  if (!slug) return {};
  return { application: findApplication(user.id, slug), progress: loadProgress(user.id, slug), xLink: isX(user) ? user.username : '' };
}

function tabFor(slug) {
  // tabs are named after the collection; the first application from a site records which tab is its own
  const name = PropertiesService.getScriptProperties().getProperty('TAB_' + slug);
  return name ? SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name) : null;
}

function findApplication(id, slug) {
  const sh = tabFor(slug);
  if (!sh || sh.getLastRow() < 2) return null;
  const col = HEADERS.indexOf('Account ID') + 1;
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

// ---------- the Progress tab: small JSON records by key ----------
function progressSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(PROGRESS_TAB);
  if (!sh) {
    sh = ss.insertSheet(PROGRESS_TAB);
    const head = ['Key', 'Account ID', 'Site', 'Updated'].concat(Array.from({ length: CHUNKS }, (_, i) => 'Data ' + (i + 1)));
    sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  }
  return sh;
}
function kvRow(sh, key) {
  if (sh.getLastRow() < 2) return null;
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(key).matchEntireCell(true).findNext();
}
function kvGet(key) {
  const sh = progressSheet(), hit = kvRow(sh, key);
  if (!hit) return null;
  try { return JSON.parse(sh.getRange(hit.getRow(), 5, 1, CHUNKS).getValues()[0].join('')); } catch (e) { return null; }
}
function kvPut(key, id, site, obj) {
  const text = JSON.stringify(obj || {});
  if (text.length > CHUNK * CHUNKS) throw fail('Too much to save.');
  const sh = progressSheet(), hit = kvRow(sh, key);
  const cells = [key, "'" + id, site, new Date()].concat(Array.from({ length: CHUNKS }, (_, i) => text.slice(i * CHUNK, (i + 1) * CHUNK)));
  if (hit) sh.getRange(hit.getRow(), 1, 1, cells.length).setValues([cells]);
  else sh.appendRow(cells);
}
function loadProgress(id, slug) { return kvGet(id + ':' + slug); }

function save(d) {
  const user = verify(d.session, slugOf(d)), slug = slugOf(d);
  if (!slug) throw fail('Bad request.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { kvPut(user.id + ':' + slug, user.id, slug, d.progress || {}); } finally { lock.releaseLock(); }
  return { ok: true };
}

// ---------- change the wallet on an application (step 3's "Change wallet") ----------
function changeWallet(d) {
  const user = verify(d.session, slugOf(d)), slug = slugOf(d), conf = siteConfig(slug);
  if (conf.open === false) throw fail('Applications are closed, so wallets can’t be changed now.');
  const wallet = String(d.wallet || '').trim();
  if (!/^[A-Za-z0-9:._-]{20,120}$/.test(wallet)) throw fail('That wallet address looks wrong.');
  const sh = tabFor(slug);
  if (!sh || sh.getLastRow() < 2) throw fail('Apply first.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues(), w = wallet.toLowerCase();
    let mine = -1;
    rows.forEach((r, i) => { if (plain(r[9]) === user.id) mine = i; });
    if (mine < 0) throw fail('Apply first.');
    rows.forEach((r, i) => { if (i !== mine && plain(r[1]).toLowerCase() === w) throw fail('This wallet is already on another application.'); });
    sh.getRange(mine + 2, 2).setValue(clean(wallet, 120));
  } finally { lock.releaseLock(); }
  return { ok: true, application: findApplication(user.id, slug) };
}

// ---------- the character post: from the signed-in X account, naming the chosen character ----------
function charPost(d) {
  const user = verify(d.session, slugOf(d));
  const t = String(d.url || '').trim().match(TWEET_RE);
  if (!t) throw fail('Paste the full link to your post, like https://x.com/you/status/123…');
  const res = UrlFetchApp.fetch('https://publish.twitter.com/oembed?omit_script=true&dnt=true&url=' +
    encodeURIComponent('https://twitter.com/' + t[1] + '/status/' + t[2]), { muteHttpExceptions: true });
  if (res.getResponseCode() === 404) throw fail('Post not found. Make sure it’s public and not deleted.');
  if (res.getResponseCode() !== 200) throw fail('Could not reach X to check the post. Try again in a minute.');
  const data = JSON.parse(res.getContentText() || '{}');
  const author = String(data.author_url || '').replace(/\/+$/, '').split('/').pop() || '';
  if (author.toLowerCase() !== String(user.username).toLowerCase()) throw fail('That post was made by @' + (author || '?') + ', not @' + user.username + '.');
  const name = String(d.piece || '').trim();
  if (name && String(data.html || '').toLowerCase().indexOf(name.toLowerCase()) < 0) throw fail('The post doesn’t mention ' + name + '. Keep the character’s name in it.');
  return { ok: true };
}

// ---------- change the chosen character on an application ----------
function changePiece(d) {
  const user = verify(d.session, slugOf(d)), slug = slugOf(d), sh = tabFor(slug);
  if (!sh || sh.getLastRow() < 2) throw fail('Apply first.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ids = sh.getRange(2, 10, sh.getLastRow() - 1, 1).getValues();
    const i = ids.findIndex((r) => plain(r[0]) === user.id);
    if (i < 0) throw fail('Apply first.');
    sh.getRange(i + 2, 6, 1, 3).setValues([[clean(d.piece, 80), clean(d.pieceId, 80), clean(d.traits, 2000)]]);
  } finally { lock.releaseLock(); }
  return { ok: true, application: findApplication(user.id, slug) };
}

// ---------- applications ----------
function apply(d) {
  const user = d.session ? verify(d.session, slugOf(d)) : null;
  if (REQUIRE_LOGIN && !user) throw fail('Log in first.', 'discord_reauth');
  const slug = slugOf(d), conf = siteConfig(slug);
  const tabName = clean(d.collection || slug || 'Applications', 60).replace(/[\[\]\*\/\\\?:]/g, '') || 'Applications';
  const wallet = String(d.wallet || '').trim();
  let x = String(d.x || '').trim().replace(/^@/, '');
  const discord = user ? (isX(user) ? '' : user.username) : String(d.discord || '').trim();
  if (!/^[A-Za-z0-9:._-]{20,120}$/.test(wallet)) throw fail('That wallet address looks wrong.');

  // the site's requirements, checked here so they can't be skipped
  let xVerified = '', taskNote = '';
  const isApp = Array.isArray(conf.pinnedPosts); // application sites list their requirements in config.js
  if (user && isX(user)) { x = user.username; xVerified = 'yes'; }
  else if (user && isApp) {
    // Discord requirements, for when a collection has a server (not used yet)
    if (conf.minAccountAgeDays > 0 && ageDays(user.id) < conf.minAccountAgeDays)
      throw fail('Your Discord account must be at least ' + conf.minAccountAgeDays + ' days old to apply.', 'account_too_new');
    if (conf.discordServerId) {
      if (!validToken(d.token)) throw fail('Reconnect Discord so we can check your server membership.', 'discord_token');
      const m = memberCheck(d.token, conf);
      if (!m.member) throw fail('Join ' + (conf.discordServerName || 'the Discord server') + ' first.', 'not_in_guild');
      if (m.pending) throw fail('Accept the server rules in Discord first.', 'guild_pending');
      if (!m.role) throw fail('You need one of the required Discord roles.', 'missing_role');
    }
  }
  if (user && isApp) {
    if (!isX(user)) throw fail('Verify your X account first.', 'x_required');
    const t = d.tasks || {}, notes = [];
    if (conf.xHandle) { if (!t.follow) throw fail('Follow @' + String(conf.xHandle).replace(/^@/, '') + ' on X first.', 'follow_required'); notes.push('follow'); }
    (conf.pinnedPosts || []).forEach((u, i) => {
      const id = (String(u).match(/status(?:es)?\/(\d{5,25})/) || [])[1];
      if (!id) return;
      if (!(t.like || {})[id] || !(t.repost || {})[id]) throw fail('Like and repost the pinned post' + (conf.pinnedPosts.length > 1 ? 's' : '') + ' first.', 'post_required');
      notes.push('like+repost ' + (i + 1));
    });
    taskNote = notes.join(', ');
  }
  if (!HANDLE_RE.test(x)) throw fail('That X handle looks wrong.');
  if (discord && !/^[A-Za-z0-9_.]{2,32}(#\d{4})?$/.test(discord)) throw fail('That Discord username looks wrong.');
  if (!discord && !(user && isX(user))) throw fail('That Discord username looks wrong.');

  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(tabName);
    if (!sh) {
      sh = ss.insertSheet(tabName); sh.appendRow(HEADERS); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sh.getRange(2, HEADERS.indexOf('Status') + 1, 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
    }
    if (slug) PropertiesService.getScriptProperties().setProperty('TAB_' + slug, tabName);
    const last = sh.getLastRow();
    if (last > 1) {
      const rows = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
      const w = wallet.toLowerCase(), h = x.toLowerCase();
      for (const r of rows) {
        if (user && plain(r[9]) === user.id) throw fail('This ' + (isX(user) ? 'X' : 'Discord') + ' account already applied.', 'already_applied');
        if (plain(r[1]).toLowerCase() === w) throw fail('This wallet already applied.');
        if (plain(r[2]).toLowerCase() === h) throw fail('This X account already applied.');
      }
    }
    sh.appendRow([new Date(), clean(wallet, 120), clean(x, 20), clean(discord, 40), clean(d.answer, 500),
      clean(d.piece, 80), clean(d.pieceId, 80), clean(d.traits, 2000), clean(d.page, 200), user ? "'" + user.id : '',
      xVerified, clean(taskNote, 200), 'Under review', clean(d.progress, 120)]);
  } finally { lock.releaseLock(); }
  return { ok: true, application: user ? findApplication(user.id, slug) : null };
}
