// Pulse Stream accounts API — a Cloudflare Worker with a D1 database (binding: DB).
// Sign up / sign in with a username and password, public profiles, follow people,
// followers & following lists, people search, an activity feed, and synced likes & artists.
// Passwords are stored only as PBKDF2-SHA256 hashes with a random salt.

const ALLOWED = ['https://pulse.dailynoor.org', 'https://arnes2022.github.io', 'http://localhost:8767'];
const NOW = () => Date.now();
const USER_RE = /^[a-z0-9_.]{3,20}$/;
const COLORS = ['#10B981', '#E3C26B', '#6C8CF5', '#F26D6D', '#B57CF2', '#F2A65A', '#3CC6D8', '#E06AB0'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, bio TEXT DEFAULT '', color TEXT, public INTEGER DEFAULT 1, pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL, created INTEGER)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER, last INTEGER)`,
  `CREATE TABLE IF NOT EXISTS follows (follower INTEGER NOT NULL, followee INTEGER NOT NULL, created INTEGER, PRIMARY KEY (follower, followee))`,
  `CREATE INDEX IF NOT EXISTS follows_followee ON follows (followee)`,
  `CREATE TABLE IF NOT EXISTS likes (user_id INTEGER PRIMARY KEY, data TEXT, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS artists (user_id INTEGER PRIMARY KEY, data TEXT, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, type TEXT, data TEXT, created INTEGER)`,
  `CREATE INDEX IF NOT EXISTS activity_user ON activity (user_id, created)`,
  `CREATE TABLE IF NOT EXISTS fails (key TEXT, at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS resets (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, code_hash TEXT, expires INTEGER, tries INTEGER DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS avatars (user_id INTEGER PRIMARY KEY, data TEXT, updated INTEGER)`,
  `CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL, jwk TEXT NOT NULL, alg INTEGER, sign_count INTEGER DEFAULT 0, name TEXT, transports TEXT, created INTEGER, last_used INTEGER)`,
  `CREATE INDEX IF NOT EXISTS passkeys_user ON passkeys (user_id)`,
  `CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, challenge TEXT, user_id INTEGER, kind TEXT, rp TEXT, expires INTEGER)`,
  `CREATE TABLE IF NOT EXISTS shorts (id TEXT PRIMARY KEY, hash TEXT UNIQUE, data TEXT, created INTEGER, hits INTEGER DEFAULT 0)`,
];

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
async function pbkdf2(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256));
}
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function cors(origin) {
  return { 'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0], 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
}
const json = (data, status, origin) => new Response(JSON.stringify(data), { status, headers: { ...cors(origin), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const privateUser = (u, env) => u && ({ ...publicUser(u), email: u.email || '', isAdmin: !!env && isAdmin(env, u) });
const isAdmin = (env, u) => !!u && String(env.ADMIN_USERS || '').toLowerCase().split(/[\s,]+/).filter(Boolean).includes(u.username);
const avatarUrl = (u) => (u && u.avatar_v ? `https://pulse-api.dailynoor.org/avatar/${u.username}?v=${u.avatar_v}` : '');
const publicUser = (u) => u && ({ username: u.username, name: u.name, bio: u.bio || '', color: u.color, public: !!u.public, created: u.created, avatar: avatarUrl(u) });

let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((q) => db.prepare(q)));
  try { await db.prepare('ALTER TABLE users ADD COLUMN email TEXT').run(); } catch { /* already there */ }
  try { await db.prepare('ALTER TABLE users ADD COLUMN blocked INTEGER DEFAULT 0').run(); } catch { /* already there */ }
  try { await db.prepare('ALTER TABLE users ADD COLUMN avatar_v INTEGER').run(); } catch { /* already there */ }
  await db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users (email)').run();
  schemaReady = true;
}
const EMAIL_RE = /^[^\s@<>",;]{1,64}@[^\s@<>",;]{1,190}\.[a-z]{2,24}$/i;
const normEmail = (e) => clean(e, 254).toLowerCase();
// Email sending: Cloudflare Email Service (binding EMAIL, Workers Paid) or Resend (secret RESEND_API_KEY).
const canEmail = (env) => !!(env.EMAIL || env.RESEND_API_KEY);
async function sendEmail(env, to, subject, text, html) {
  const from = env.MAIL_FROM || 'no-reply@dailynoor.org';
  if (env.EMAIL) { await env.EMAIL.send({ from: { address: from, name: 'Pulse Stream' }, to, subject, text, html }); return; }
  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `Pulse Stream <${from}>`, to: [to], subject, text, html }) });
    if (!r.ok) throw new Error('email failed ' + r.status);
    return;
  }
  throw new Error('email not configured');
}
function resetEmail(name, code, link) {
  const text = `Salaam ${name},\n\nYour Pulse Stream reset code is ${code}\n\nOr open this link to choose a new password:\n${link}\n\nThe code works for 30 minutes. If you didn't ask for this, you can ignore this email.`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:460px;margin:auto;padding:24px;background:#121315;color:#F4F1E8;border-radius:16px">
<div style="letter-spacing:6px;font-size:13px;color:#E3C26B">PULSE STREAM</div><p>Salaam ${htmlEsc(name)},</p><p>Your reset code is</p>
<div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#2BD67B;margin:8px 0 18px">${code}</div>
<p><a href="${htmlEsc(link)}" style="display:inline-block;background:#2BD67B;color:#0b0d0f;padding:12px 22px;border-radius:999px;font-weight:700;text-decoration:none">Choose a new password</a></p>
<p style="color:#8E8A80;font-size:13px">The code works for 30 minutes. If you didn't ask for this, you can ignore this email.</p></div>`;
  return { text, html };
}

async function me(req, db) {
  const h = req.headers.get('Authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const th = await sha256(token);
  const row = await db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND IFNULL(u.blocked, 0) = 0').bind(th).first();
  if (row) db.prepare('UPDATE sessions SET last = ? WHERE token_hash = ?').bind(NOW(), th).run();
  return row ? { ...row, token_hash: th } : null;
}
async function newSession(db, userId) {
  const token = rand(32);
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created, last) VALUES (?, ?, ?, ?)').bind(await sha256(token), userId, NOW(), NOW()).run();
  return token;
}
async function tooMany(db, key, limit, windowMs) {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM fails WHERE key = ? AND at > ?').bind(key, NOW() - windowMs).first();
  return (r?.n || 0) >= limit;
}
const fail = (db, key) => db.prepare('INSERT INTO fails (key, at) VALUES (?, ?)').bind(key, NOW()).run();
async function counts(db, id) {
  const [a, b] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee = ?').bind(id),
    db.prepare('SELECT COUNT(*) AS n FROM follows WHERE follower = ?').bind(id),
  ]);
  return { followers: a.results[0].n, following: b.results[0].n };
}
async function listOf(db, key, id) {
  const q = key === 'followers'
    ? 'SELECT u.* FROM follows f JOIN users u ON u.id = f.follower WHERE f.followee = ? ORDER BY f.created DESC LIMIT 500'
    : 'SELECT u.* FROM follows f JOIN users u ON u.id = f.followee WHERE f.follower = ? ORDER BY f.created DESC LIMIT 500';
  return (await db.prepare(q).bind(id).all()).results.map(publicUser);
}
const blob = async (db, table, id) => { const r = await db.prepare(`SELECT data FROM ${table} WHERE user_id = ?`).bind(id).first(); try { return r ? JSON.parse(r.data) : []; } catch { return []; } };
async function addActivity(db, userId, type, data) {
  await db.prepare('INSERT INTO activity (user_id, type, data, created) VALUES (?, ?, ?, ?)').bind(userId, type, JSON.stringify(data), NOW()).run();
}
const feedRow = (r) => ({ id: r.id, type: r.type, at: r.created, user: { username: r.username, name: r.name, color: r.color, avatar: avatarUrl(r) }, data: (() => { try { return JSON.parse(r.data); } catch { return {}; } })() });

// A track as it may be stored or shown to others: only plain fields, http(s) links.
function slimItem(t) {
  if (!t || typeof t !== 'object') return null;
  const url = (u) => (typeof u === 'string' && /^https:\/\//.test(u) && u.length < 2000 ? u : undefined);
  const out = { id: clean(t.id, 120), kind: clean(t.kind, 12), title: clean(t.title, 200), artist: clean(t.artist, 200), art: url(t.art), src: url(t.src),
    duration: Number(t.duration) || 0, preview: !!t.preview, fullDuration: Number(t.fullDuration) || 0, appleId: t.appleId ? clean(t.appleId, 30) : undefined,
    date: t.date ? clean(t.date, 40) : undefined, link: url(t.link), name: t.name ? clean(t.name, 200) : undefined, pic: url(t.pic), fans: Number(t.fans) || undefined,
    show: t.show && typeof t.show === 'object' ? { id: clean(t.show.id, 60), title: clean(t.show.title, 200), art: url(t.show.art), feedUrl: url(t.show.feedUrl) } : undefined,
    transcript: t.transcript && url(t.transcript.url) ? { url: url(t.transcript.url), type: clean(t.transcript.type, 40) } : undefined };
  return out.id ? out : null;
}

// ---- passkeys (Face ID / fingerprint sign-in, WebAuthn) ----
// The phone keeps the private key; we keep only the public key and check signatures.
const PASSKEY_RP = { 'https://pulse.dailynoor.org': 'pulse.dailynoor.org', 'http://localhost:8767': 'localhost' };
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const sha256b = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
const eqBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// Minimal CBOR reader, enough for WebAuthn attestation objects and COSE keys.
function cbor(bytes) {
  let i = 0;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const len = (info) => { if (info < 24) return info; if (info === 24) return bytes[i++]; if (info === 25) { const v = dv.getUint16(i); i += 2; return v; } if (info === 26) { const v = dv.getUint32(i); i += 4; return v; } if (info === 27) { const v = Number(dv.getBigUint64(i)); i += 8; return v; } throw new Error('cbor len'); };
  const item = () => {
    const b = bytes[i++], major = b >> 5, info = b & 31;
    if (major === 0) return len(info);
    if (major === 1) return -1 - len(info);
    if (major === 2) { const n = len(info); const v = bytes.slice(i, i + n); i += n; return v; }
    if (major === 3) { const n = len(info); const v = new TextDecoder().decode(bytes.slice(i, i + n)); i += n; return v; }
    if (major === 4) { const n = len(info); const a = []; for (let k = 0; k < n; k++) a.push(item()); return a; }
    if (major === 5) { const n = len(info); const m = new Map(); for (let k = 0; k < n; k++) { const key = item(); m.set(key, item()); } return m; }
    if (major === 7) { if (info === 20) return false; if (info === 21) return true; if (info === 22) return null; throw new Error('cbor simple'); }
    throw new Error('cbor type');
  };
  const v = item();
  return { value: v, end: i };
}
function parseAuthData(ad) {
  const out = { rpIdHash: ad.slice(0, 32), flags: ad[32], signCount: new DataView(ad.buffer, ad.byteOffset + 33, 4).getUint32(0) };
  if (out.flags & 0x40) {
    const credLen = (ad[53] << 8) | ad[54];
    out.credId = ad.slice(55, 55 + credLen);
    const k = cbor(ad.slice(55 + credLen));
    out.cose = k.value;
  }
  return out;
}
function coseToJwk(m) {
  const alg = m.get(3);
  if (m.get(1) === 2 && alg === -7 && m.get(-1) === 1) return { alg, jwk: { kty: 'EC', crv: 'P-256', x: b64u(m.get(-2)), y: b64u(m.get(-3)), ext: true } };
  if (m.get(1) === 3 && alg === -257) return { alg, jwk: { kty: 'RSA', n: b64u(m.get(-1)), e: b64u(m.get(-2)), alg: 'RS256', ext: true } };
  throw new Error('Unsupported key type');
}
function derToRaw(der) {   // ECDSA signatures come DER-encoded; WebCrypto wants r||s
  let i = 2; if (der[1] & 0x80) i += der[1] & 0x7f;
  const rd = () => { i++; const n = der[i++]; let v = der.slice(i, i + n); i += n; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  const r = rd(), s2 = rd(); const out = new Uint8Array(64); out.set(r); out.set(s2, 32); return out;
}
async function verifySig(row, data, sig) {
  const jwk = JSON.parse(row.jwk);
  if (row.alg === -7) { const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(sig), data); }
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
}
async function newChallenge(db, kind, rp, userId = null) {
  const id = rand(16), challenge = b64u(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare('DELETE FROM challenges WHERE expires < ?').bind(NOW()).run();
  await db.prepare('INSERT INTO challenges (id, challenge, user_id, kind, rp, expires) VALUES (?, ?, ?, ?, ?, ?)').bind(id, challenge, userId, kind, rp, NOW() + 300000).run();
  return { id, challenge };
}
async function takeChallenge(db, id, kind) {
  const row = await db.prepare('SELECT * FROM challenges WHERE id = ? AND kind = ?').bind(String(id || ''), kind).first();
  if (row) await db.prepare('DELETE FROM challenges WHERE id = ?').bind(row.id).run();
  return row && row.expires > NOW() ? row : null;
}
function checkClientData(cdBytes, type, challenge, origin) {
  const cd = JSON.parse(new TextDecoder().decode(cdBytes));
  if (cd.type !== type) throw new Error('Wrong type');
  if (cd.challenge !== challenge) throw new Error('Wrong challenge');
  if (cd.origin !== origin) throw new Error('Wrong site');
}

// ---- short share links: ps.dailynoor.org/<id> → a preview card, then the song or episode in Pulse Stream ----
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const shortId = () => [...crypto.getRandomValues(new Uint8Array(7))].map((b) => B62[b % 62]).join('');
const htmlEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function openShort(db, id) {
  const row = id && /^[0-9A-Za-z]{5,12}$/.test(id) ? await db.prepare('SELECT data FROM shorts WHERE id = ?').bind(id).first() : null;
  if (!row) return Response.redirect('https://pulse.dailynoor.org/', 302);
  db.prepare('UPDATE shorts SET hits = hits + 1 WHERE id = ?').bind(id).run();
  const d = JSON.parse(row.data);
  const target = `https://pulse.dailynoor.org/#play/${d.p}${d.at ? '/' + d.at : ''}`;
  const desc = `${d.artist ? d.artist + ' · ' : ''}${{ episode: 'Podcast episode', radio: 'Live radio', quran: 'Quran recitation' }[d.kind] || 'Song'} · Listen on Pulse Stream`;
  const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${htmlEsc(d.title)} · Pulse Stream</title>
<meta property="og:type" content="music.song"><meta property="og:site_name" content="Pulse Stream">
<meta property="og:title" content="${htmlEsc(d.title)}"><meta property="og:description" content="${htmlEsc(desc)}">
${d.art ? `<meta property="og:image" content="${htmlEsc(d.art)}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="description" content="${htmlEsc(desc)}"><meta http-equiv="refresh" content="0;url=${htmlEsc(target)}">
<style>body{margin:0;background:#121315;color:#F4F1E8;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center}a{color:#2BD67B}</style></head>
<body><div><p>Opening <b>${htmlEsc(d.title)}</b> in Pulse Stream…</p><p><a href="${htmlEsc(target)}">Tap here if it doesn’t open</a></p></div>
<script>location.replace(${JSON.stringify(target)})</script></body></html>`;
  return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

async function handle(req, env) {
  const origin = req.headers.get('Origin') || '';
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
  {
    const u = new URL(req.url);
    const av = req.method === 'GET' && u.pathname.match(/^\/avatar\/([a-z0-9_.]{3,20})$/);
    if (av) {
      await ensureSchema(env.DB);
      const row = await env.DB.prepare('SELECT a.data FROM avatars a JOIN users u ON u.id = a.user_id WHERE u.username = ? AND IFNULL(u.blocked, 0) = 0').bind(av[1]).first();
      if (!row) return new Response('Not found', { status: 404 });
      const bin = Uint8Array.from(atob(row.data), (c) => c.charCodeAt(0));
      return new Response(bin, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*' } });
    }
    if (req.method === 'GET' && (u.hostname === 'ps.dailynoor.org' || u.pathname.startsWith('/s/'))) {
      await ensureSchema(env.DB);
      const id = u.hostname === 'ps.dailynoor.org' ? u.pathname.slice(1) : u.pathname.slice(3);
      return openShort(env.DB, id.replace(/\/+$/, ''));
    }
  }
  if (origin && !ALLOWED.includes(origin)) return json({ error: 'Not allowed' }, 403, origin);
  const db = env.DB;
  await ensureSchema(db);
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const ip = req.headers.get('CF-Connecting-IP') || 'ip';
  let body = {};
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const text = await req.text();
    if (text.length > 400000) return json({ error: 'Too large' }, 413, origin);
    try { body = text ? JSON.parse(text) : {}; } catch { return json({ error: 'Bad JSON' }, 400, origin); }
  }
  const E = (msg, status = 400) => json({ error: msg }, status, origin);
  const ok = (data) => json(data, 200, origin);

  if (path === '/' ) return ok({ ok: true, service: 'pulse-api' });

  if (path === '/s' && req.method === 'POST') {
    const p = String(body.p || '');
    if (!/^[A-Za-z0-9_-]{20,4000}$/.test(p)) return E('Bad link');
    const art = typeof body.art === 'string' && /^https:\/\//.test(body.art) && body.art.length < 1500 ? body.art : '';
    const data = { p, at: Math.max(0, Math.floor(Number(body.at) || 0)) || undefined, title: clean(body.title, 160) || 'Shared on Pulse Stream', artist: clean(body.artist, 160), art, kind: clean(body.kind, 12) };
    const hash = await sha256(JSON.stringify(data));
    const found = await db.prepare('SELECT id FROM shorts WHERE hash = ?').bind(hash).first();
    if (found) return ok({ id: found.id, url: 'https://ps.dailynoor.org/' + found.id });
    if (await tooMany(db, 'short:' + ip, 300, 3600000)) return E('Too many links. Try again later.', 429);
    await fail(db, 'short:' + ip);
    for (let i = 0; i < 4; i++) {
      const id = shortId();
      const r = await db.prepare('INSERT OR IGNORE INTO shorts (id, hash, data, created) VALUES (?, ?, ?, ?)').bind(id, hash, JSON.stringify(data), NOW()).run();
      if (r.meta.changes) return ok({ id, url: 'https://ps.dailynoor.org/' + id });
    }
    return E('Try again', 500);
  }

  // ---- sign up / sign in ----
  if (path === '/signup' && req.method === 'POST') {
    const username = clean(body.username, 20).toLowerCase(), name = clean(body.name, 40) || username, pw = String(body.password || '');
    const email = body.email ? normEmail(body.email) : null;
    if (!USER_RE.test(username)) return E('Usernames are 3–20 letters, numbers, _ or .');
    if (email && !EMAIL_RE.test(email)) return E('That email doesn’t look right.');
    if (email && await db.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()) return E('That email already has an account. Sign in, or reset your password.', 409);
    if (pw.length < 8 || pw.length > 200) return E('Passwords need at least 8 characters.');
    if (await tooMany(db, 'signup:' + ip, 5, 3600000)) return E('Too many new accounts from here. Try again later.', 429);
    if (await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) return E('That username is taken.', 409);
    const salt = rand(16), hash = await pbkdf2(pw, salt);
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const r = await db.prepare('INSERT INTO users (username, name, color, pw_hash, pw_salt, created, email) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(username, name, color, hash, salt, NOW(), email).run();
    await fail(db, 'signup:' + ip);   // counts sign-ups per address for the limit above
    const id = r.meta.last_row_id;
    const user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    return ok({ token: await newSession(db, id), user: privateUser(user, env) });
  }
  if (path === '/config' && req.method === 'GET') return ok({ emailReset: canEmail(env) });
  if (path === '/login' && req.method === 'POST') {
    const username = clean(body.username, 254).toLowerCase().replace(/^@/, ''), pw = String(body.password || '');
    if (await tooMany(db, 'login:' + username, 8, 900000) || await tooMany(db, 'loginip:' + ip, 30, 900000)) return E('Too many tries. Wait 15 minutes and try again.', 429);
    const u = await db.prepare(username.includes('@') ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE username = ?').bind(username).first();
    if (!u || !same(await pbkdf2(pw, u.pw_salt), u.pw_hash)) { await fail(db, 'login:' + username); await fail(db, 'loginip:' + ip); return E('Wrong username, email or password.', 401); }
    if (u.blocked) return E('This account has been blocked. Contact Pulse Stream for help.', 403);
    return ok({ token: await newSession(db, u.id), user: privateUser(u, env) });
  }
  // ---- forgotten password: a 6-digit code and a link by email ----
  if (path === '/forgot' && req.method === 'POST') {
    if (!canEmail(env)) return E('Email reset isn’t switched on yet.', 503);
    const who = clean(body.email, 254).toLowerCase().replace(/^@/, '');
    if (!who) return E('Type your email.');
    if (await tooMany(db, 'forgot:' + who, 3, 3600000) || await tooMany(db, 'forgotip:' + ip, 10, 3600000)) return E('Too many reset emails. Try again in an hour.', 429);
    await fail(db, 'forgot:' + who); await fail(db, 'forgotip:' + ip);
    const u = await db.prepare(who.includes('@') ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE username = ?').bind(who).first();
    if (u && u.email) {
      const token = rand(24), code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      await db.prepare('DELETE FROM resets WHERE user_id = ?').bind(u.id).run();
      await db.prepare('INSERT INTO resets (token_hash, user_id, code_hash, expires) VALUES (?, ?, ?, ?)').bind(await sha256(token), u.id, await sha256(u.id + ':' + code), NOW() + 1800000).run();
      const m = resetEmail(u.name, code, 'https://pulse.dailynoor.org/#reset/' + token);
      try { await sendEmail(env, u.email, 'Your Pulse Stream reset code: ' + code, m.text, m.html); } catch { return E('Couldn’t send the email. Try again later.', 502); }
    }
    // Same answer whether or not the account exists, so emails can't be checked here.
    return ok({ ok: true });
  }
  if (path === '/reset' && req.method === 'POST') {
    const pw = String(body.password || '');
    if (pw.length < 8 || pw.length > 200) return E('Passwords need at least 8 characters.');
    let row = null;
    if (body.token) row = await db.prepare('SELECT * FROM resets WHERE token_hash = ?').bind(await sha256(String(body.token))).first();
    else {
      const who = clean(body.email, 254).toLowerCase();
      const u = await db.prepare(who.includes('@') ? 'SELECT * FROM users WHERE email = ?' : 'SELECT * FROM users WHERE username = ?').bind(who).first();
      if (u) {
        row = await db.prepare('SELECT * FROM resets WHERE user_id = ?').bind(u.id).first();
        if (row && (row.tries >= 5 || !same(await sha256(u.id + ':' + String(body.code || '').trim()), row.code_hash))) {
          await db.prepare('UPDATE resets SET tries = tries + 1 WHERE token_hash = ?').bind(row.token_hash).run();
          return E(row.tries >= 4 ? 'Too many wrong codes. Ask for a new email.' : 'That code isn’t right.', 400);
        }
      }
    }
    if (!row || row.expires < NOW()) return E('This reset has expired. Ask for a new email.', 400);
    const salt = rand(16), hash = await pbkdf2(pw, salt);
    await db.batch([db.prepare('UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?').bind(hash, salt, row.user_id), db.prepare('DELETE FROM resets WHERE user_id = ?').bind(row.user_id), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id)]);
    const u = await db.prepare('SELECT * FROM users WHERE id = ?').bind(row.user_id).first();
    return ok({ token: await newSession(db, u.id), user: privateUser(u, env) });
  }

  const user = await me(req, db);
  const need = () => E('Sign in first.', 401);

  // ---- passkeys ----
  if (path.startsWith('/passkey')) {
    const rpId = PASSKEY_RP[origin];
    if (!rpId) return E('Face ID / fingerprint sign-in works on pulse.dailynoor.org.');
    try {
      if (path === '/passkey/register/options' && req.method === 'POST') {
        if (!user) return need();
        if (await tooMany(db, 'pkopt:' + user.id, 30, 3600000)) return E('Too many tries. Wait a while.', 429);
        await fail(db, 'pkopt:' + user.id);
        const ch = await newChallenge(db, 'reg', rpId, user.id);
        const existing = (await db.prepare('SELECT id, transports FROM passkeys WHERE user_id = ?').bind(user.id).all()).results;
        const handle = b64u((await sha256b(new TextEncoder().encode('pulse-user:' + user.id))).slice(0, 16));
        return ok({ challengeId: ch.id, publicKey: { challenge: ch.challenge, rp: { id: rpId, name: 'Pulse Stream' }, user: { id: handle, name: user.email || user.username, displayName: user.name },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 120000, attestation: 'none',
          authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
          excludeCredentials: existing.map((x) => ({ type: 'public-key', id: x.id, transports: x.transports ? JSON.parse(x.transports) : undefined })) } });
      }
      if (path === '/passkey/register/verify' && req.method === 'POST') {
        if (!user) return need();
        const ch = await takeChallenge(db, body.challengeId, 'reg');
        if (!ch || ch.user_id !== user.id || ch.rp !== rpId) return E('This took too long. Try again.');
        const c = body.credential || {};
        checkClientData(unb64u(c.response?.clientDataJSON), 'webauthn.create', ch.challenge, origin);
        const att = cbor(unb64u(c.response?.attestationObject)).value;
        const ad = parseAuthData(att.get('authData'));
        if (!eqBytes(ad.rpIdHash, await sha256b(new TextEncoder().encode(rpId)))) return E('Wrong site.');
        if (!(ad.flags & 0x01) || !(ad.flags & 0x04)) return E('Face ID or fingerprint wasn’t confirmed.');
        if (!ad.credId || !ad.cose) return E('No key received.');
        const id = b64u(ad.credId);
        if (id !== c.id) return E('Key mismatch.');
        const { alg, jwk } = coseToJwk(ad.cose);
        const name = clean(body.name, 40) || 'This device';
        const transports = Array.isArray(c.response?.transports) ? JSON.stringify(c.response.transports.slice(0, 6).map((t) => clean(t, 20))) : null;
        await db.prepare('INSERT INTO passkeys (id, user_id, jwk, alg, sign_count, name, transports, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, user.id, JSON.stringify(jwk), alg, ad.signCount, name, transports, NOW()).run();
        return ok({ ok: true, passkey: { id, name, created: NOW() } });
      }
      if (path === '/passkey/login/options' && req.method === 'POST') {
        if (await tooMany(db, 'pklogin:' + ip, 60, 900000)) return E('Too many tries. Wait 15 minutes.', 429);
        await fail(db, 'pklogin:' + ip);
        const ch = await newChallenge(db, 'auth', rpId);
        return ok({ challengeId: ch.id, publicKey: { challenge: ch.challenge, rpId, timeout: 120000, userVerification: 'required', allowCredentials: [] } });
      }
      if (path === '/passkey/login/verify' && req.method === 'POST') {
        const ch = await takeChallenge(db, body.challengeId, 'auth');
        if (!ch || ch.rp !== rpId) return E('This took too long. Try again.');
        const c = body.credential || {};
        const row = await db.prepare('SELECT p.*, u.blocked FROM passkeys p JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(String(c.id || '')).first();
        if (!row) return E('This passkey isn’t on any Pulse Stream account any more. Sign in with your password.', 401);
        if (row.blocked) return E('This account has been blocked. Contact Pulse Stream for help.', 403);
        const cdBytes = unb64u(c.response?.clientDataJSON), adBytes = unb64u(c.response?.authenticatorData);
        checkClientData(cdBytes, 'webauthn.get', ch.challenge, origin);
        const ad = parseAuthData(adBytes);
        if (!eqBytes(ad.rpIdHash, await sha256b(new TextEncoder().encode(rpId)))) return E('Wrong site.');
        if (!(ad.flags & 0x01) || !(ad.flags & 0x04)) return E('Face ID or fingerprint wasn’t confirmed.');
        const data = new Uint8Array(adBytes.length + 32); data.set(adBytes); data.set(await sha256b(cdBytes), adBytes.length);
        if (!(await verifySig(row, data, unb64u(c.response?.signature)))) return E('Sign-in couldn’t be verified.', 401);
        if (row.sign_count > 0 && ad.signCount > 0 && ad.signCount <= row.sign_count) return E('This passkey looks copied. Sign in with your password.', 401);
        await db.prepare('UPDATE passkeys SET sign_count = ?, last_used = ? WHERE id = ?').bind(ad.signCount, NOW(), row.id).run();
        const u = await db.prepare('SELECT * FROM users WHERE id = ?').bind(row.user_id).first();
        return ok({ token: await newSession(db, u.id), user: privateUser(u, env) });
      }
    } catch (e) { return E('Face ID / fingerprint sign-in didn’t work. Try again or use your password.'); }
  }
  if (path === '/passkeys' && req.method === 'GET') {
    if (!user) return need();
    const rows = (await db.prepare('SELECT id, name, created, last_used FROM passkeys WHERE user_id = ? ORDER BY created').bind(user.id).all()).results;
    return ok({ passkeys: rows });
  }
  const pkDel = path.match(/^\/passkeys\/([A-Za-z0-9_-]{10,400})$/);
  if (pkDel && req.method === 'DELETE') {
    if (!user) return need();
    await db.prepare('DELETE FROM passkeys WHERE id = ? AND user_id = ?').bind(pkDel[1], user.id).run();
    return ok({ ok: true });
  }

  if (path === '/logout' && req.method === 'POST') { if (user) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(user.token_hash).run(); return ok({ ok: true }); }

  if (path === '/me') {
    if (!user) return need();
    if (req.method === 'GET') return ok({ user: privateUser(user, env), ...(await counts(db, user.id)), likes: await blob(db, 'likes', user.id), artists: await blob(db, 'artists', user.id) });
    if (req.method === 'PATCH') {
      const name = body.name != null ? clean(body.name, 40) : user.name, bio = body.bio != null ? clean(body.bio, 160) : user.bio;
      const color = COLORS.includes(body.color) ? body.color : user.color, pub = body.public != null ? (body.public ? 1 : 0) : user.public;
      await db.prepare('UPDATE users SET name = ?, bio = ?, color = ?, public = ? WHERE id = ?').bind(name || user.username, bio, color, pub, user.id).run();
      return ok({ user: privateUser({ ...user, name: name || user.username, bio, color, public: pub }, env) });
    }
    if (req.method === 'DELETE') {
      await db.prepare('DELETE FROM resets WHERE user_id = ?').bind(user.id).run();
      await db.prepare('DELETE FROM avatars WHERE user_id = ?').bind(user.id).run();
      await db.prepare('DELETE FROM passkeys WHERE user_id = ?').bind(user.id).run();
      await db.batch(['DELETE FROM sessions WHERE user_id = ?', 'DELETE FROM follows WHERE follower = ? OR followee = ?', 'DELETE FROM likes WHERE user_id = ?', 'DELETE FROM artists WHERE user_id = ?', 'DELETE FROM activity WHERE user_id = ?', 'DELETE FROM users WHERE id = ?']
        .map((q) => { const st = db.prepare(q); return q.includes('OR') ? st.bind(user.id, user.id) : st.bind(user.id); }));
      return ok({ ok: true });
    }
  }
  if (path === '/me/avatar' && (req.method === 'PUT' || req.method === 'DELETE')) {
    if (!user) return need();
    if (req.method === 'DELETE') {
      await db.batch([db.prepare('DELETE FROM avatars WHERE user_id = ?').bind(user.id), db.prepare('UPDATE users SET avatar_v = NULL WHERE id = ?').bind(user.id)]);
      return ok({ user: privateUser({ ...user, avatar_v: null }, env) });
    }
    if (await tooMany(db, 'avatar:' + user.id, 30, 3600000)) return E('Too many changes. Try again later.', 429);
    const m = String(body.image || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[1].length > 200000) return E('That picture couldn’t be used. Try another one.');
    const head = atob(m[1].slice(0, 8));
    if (head.charCodeAt(0) !== 0xFF || head.charCodeAt(1) !== 0xD8) return E('That picture couldn’t be used. Try another one.');
    await fail(db, 'avatar:' + user.id);
    const v = NOW();
    await db.batch([db.prepare('INSERT INTO avatars (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated').bind(user.id, m[1], v),
      db.prepare('UPDATE users SET avatar_v = ? WHERE id = ?').bind(v, user.id)]);
    return ok({ user: privateUser({ ...user, avatar_v: v }, env) });
  }
  if (path === '/me/email' && req.method === 'PUT') {   // add or change the email; needs the password
    if (!user) return need();
    if (await tooMany(db, 'email:' + user.id, 10, 3600000)) return E('Too many tries. Wait a while.', 429);
    if (!same(await pbkdf2(String(body.password || ''), user.pw_salt), user.pw_hash)) { await fail(db, 'email:' + user.id); return E('Wrong password.', 400); }
    const email = body.email ? normEmail(body.email) : null;
    if (email && !EMAIL_RE.test(email)) return E('That email doesn’t look right.');
    if (email && await db.prepare('SELECT 1 FROM users WHERE email = ? AND id != ?').bind(email, user.id).first()) return E('That email is used by another account.', 409);
    await db.prepare('UPDATE users SET email = ? WHERE id = ?').bind(email, user.id).run();
    return ok({ user: privateUser({ ...user, email }, env) });
  }
  if ((path === '/me/likes' || path === '/me/artists') && req.method === 'PUT') {
    if (!user) return need();
    const items = (Array.isArray(body.items) ? body.items : []).slice(0, 1000).map(slimItem).filter(Boolean);
    const table = path.endsWith('likes') ? 'likes' : 'artists';
    await db.prepare(`INSERT INTO ${table} (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated`).bind(user.id, JSON.stringify(items), NOW()).run();
    return ok({ ok: true, count: items.length });
  }
  if (path === '/me/activity' && req.method === 'POST') {
    if (!user) return need();
    const type = ['like', 'artist', 'share'].includes(body.type) ? body.type : null;
    const item = slimItem(body.item);
    if (!type || !item) return E('Bad activity');
    if (await tooMany(db, 'act:' + user.id, 120, 3600000)) return ok({ ok: true, skipped: true });
    await fail(db, 'act:' + user.id);
    await addActivity(db, user.id, type, item);
    return ok({ ok: true });
  }
  if (path === '/feed' && req.method === 'GET') {
    if (!user) return need();
    const before = Number(url.searchParams.get('before')) || NOW() + 1;
    const rows = (await db.prepare(`SELECT a.*, u.username, u.name, u.color, u.avatar_v FROM activity a JOIN users u ON u.id = a.user_id
      WHERE (a.user_id IN (SELECT followee FROM follows WHERE follower = ?) AND u.public = 1 OR a.user_id = ?) AND a.created < ? ORDER BY a.created DESC LIMIT 60`).bind(user.id, user.id, before).all()).results;
    return ok({ items: rows.map(feedRow) });
  }
  if (path === '/search' && req.method === 'GET') {
    const q = clean(url.searchParams.get('q'), 40).toLowerCase().replace(/^@/, '');
    if (!q) return ok({ users: [] });
    const like = '%' + q.replace(/[%_]/g, '') + '%';
    const rows = (await db.prepare('SELECT * FROM users WHERE (username LIKE ? OR lower(name) LIKE ?) AND IFNULL(blocked, 0) = 0 ORDER BY (username = ?) DESC, created DESC LIMIT 30').bind(like, like, q).all()).results;
    return ok({ users: rows.map(publicUser) });
  }
  if (path === '/people' && req.method === 'GET') {   // newest people, to find someone to follow
    const rows = (await db.prepare('SELECT * FROM users WHERE IFNULL(blocked, 0) = 0 ORDER BY created DESC LIMIT 30').all()).results;
    return ok({ users: rows.map(publicUser) });
  }

  // ---- Manager (owner) tools: only usernames listed in ADMIN_USERS ----
  if (path.startsWith('/admin')) {
    if (!user || !isAdmin(env, user)) return E('Only the Pulse Stream manager can open this.', 403);
    if (path === '/admin/stats' && req.method === 'GET') {
      const week = NOW() - 7 * 86400000, month = NOW() - 30 * 86400000;
      const q = (sql, ...b) => db.prepare(sql).bind(...b);
      const r = await db.batch([q('SELECT COUNT(*) AS n FROM users'), q('SELECT COUNT(*) AS n FROM users WHERE created > ?', week), q('SELECT COUNT(DISTINCT user_id) AS n FROM sessions WHERE last > ?', month),
        q('SELECT COUNT(*) AS n FROM follows'), q("SELECT COUNT(*) AS n FROM activity WHERE type = 'like'"), q('SELECT COUNT(*) AS n FROM shorts'), q('SELECT IFNULL(SUM(hits), 0) AS n FROM shorts'),
        q('SELECT COUNT(*) AS n FROM users WHERE IFNULL(blocked, 0) = 1'), q("SELECT COUNT(*) AS n FROM users WHERE email IS NULL OR email = ''")]);
      const n = r.map((x) => x.results[0].n);
      return ok({ users: n[0], newThisWeek: n[1], activeThisMonth: n[2], follows: n[3], likes: n[4], shareLinks: n[5], shareOpens: n[6], blocked: n[7], noEmail: n[8], emailReset: canEmail(env) });
    }
    if (path === '/admin/users' && req.method === 'GET') {
      const qs = clean(url.searchParams.get('q'), 60).toLowerCase(), off = Math.max(0, Number(url.searchParams.get('offset')) || 0);
      const like = '%' + qs.replace(/[%_]/g, '') + '%';
      const rows = (await db.prepare(`SELECT u.id, u.username, u.name, u.email, u.created, IFNULL(u.blocked, 0) AS blocked, u.public, u.avatar_v,
          (SELECT COUNT(*) FROM follows WHERE followee = u.id) AS followers, (SELECT COUNT(*) FROM follows WHERE follower = u.id) AS following,
          (SELECT MAX(last) FROM sessions WHERE user_id = u.id) AS lastSeen, (SELECT COUNT(*) FROM sessions WHERE user_id = u.id) AS devices
        FROM users u WHERE ? = '' OR u.username LIKE ? OR lower(u.name) LIKE ? OR lower(IFNULL(u.email, '')) LIKE ? ORDER BY u.created DESC LIMIT 50 OFFSET ?`).bind(qs, like, like, like, off).all()).results;
      return ok({ users: rows.map((r) => ({ ...r, id: undefined, avatar: avatarUrl(r), admin: isAdmin(env, r) })) });
    }
    if (path === '/admin/export' && req.method === 'GET') {   // backup of accounts (no passwords) for the manager's own computer
      const rows = (await db.prepare(`SELECT u.username, u.name, u.email, u.bio, u.public, IFNULL(u.blocked, 0) AS blocked, u.created,
          (SELECT COUNT(*) FROM follows WHERE followee = u.id) AS followers, (SELECT COUNT(*) FROM follows WHERE follower = u.id) AS following,
          (SELECT MAX(last) FROM sessions WHERE user_id = u.id) AS lastSeen FROM users u ORDER BY u.created`).all()).results;
      const follows = (await db.prepare('SELECT a.username AS follower, b.username AS follows, f.created FROM follows f JOIN users a ON a.id = f.follower JOIN users b ON b.id = f.followee ORDER BY f.created').all()).results;
      return ok({ exported: NOW(), users: rows, follows });
    }
    const am = path.match(/^\/admin\/users\/([a-z0-9_.]{3,20})(?:\/(reset-email|temp-password|signout|block))?$/);
    if (am) {
      const t = await db.prepare('SELECT * FROM users WHERE username = ?').bind(am[1]).first();
      if (!t) return E('No such person.', 404);
      const selfOrAdmin = isAdmin(env, t);
      if (am[2] === 'signout' && req.method === 'POST') { await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(t.id).run(); return ok({ ok: true }); }
      if (am[2] === 'block' && req.method === 'POST') {
        if (selfOrAdmin) return E('Managers can’t be blocked.');
        const on = body.blocked ? 1 : 0;
        await db.prepare('UPDATE users SET blocked = ? WHERE id = ?').bind(on, t.id).run();
        if (on) await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(t.id).run();
        return ok({ ok: true, blocked: !!on });
      }
      if (am[2] === 'temp-password' && req.method === 'POST') {
        const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
        const temp = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => chars[b % chars.length]).join('');
        const salt = rand(16), hash = await pbkdf2(temp, salt);
        await db.batch([db.prepare('UPDATE users SET pw_hash = ?, pw_salt = ? WHERE id = ?').bind(hash, salt, t.id), db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(t.id)]);
        return ok({ password: temp });
      }
      if (am[2] === 'reset-email' && req.method === 'POST') {
        if (!canEmail(env)) return E('Email reset isn’t switched on yet.', 503);
        if (!t.email) return E('This person has no email on their account.');
        const token = rand(24), code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
        await db.prepare('DELETE FROM resets WHERE user_id = ?').bind(t.id).run();
        await db.prepare('INSERT INTO resets (token_hash, user_id, code_hash, expires) VALUES (?, ?, ?, ?)').bind(await sha256(token), t.id, await sha256(t.id + ':' + code), NOW() + 1800000).run();
        const m2 = resetEmail(t.name, code, 'https://pulse.dailynoor.org/#reset/' + token);
        try { await sendEmail(env, t.email, 'Your Pulse Stream reset code: ' + code, m2.text, m2.html); } catch { return E('Couldn’t send the email.', 502); }
        return ok({ ok: true, to: t.email });
      }
      if (!am[2] && req.method === 'DELETE') {
        if (selfOrAdmin) return E('Managers can’t be deleted here.');
        await db.batch(['DELETE FROM passkeys WHERE user_id = ?', 'DELETE FROM avatars WHERE user_id = ?', 'DELETE FROM resets WHERE user_id = ?', 'DELETE FROM sessions WHERE user_id = ?', 'DELETE FROM follows WHERE follower = ? OR followee = ?', 'DELETE FROM likes WHERE user_id = ?', 'DELETE FROM artists WHERE user_id = ?', 'DELETE FROM activity WHERE user_id = ?', 'DELETE FROM users WHERE id = ?']
          .map((q) => { const st = db.prepare(q); return q.includes('OR') ? st.bind(t.id, t.id) : st.bind(t.id); }));
        return ok({ ok: true });
      }
    }
    return E('Not found', 404);
  }

  const m = path.match(/^\/users\/([a-z0-9_.]{3,20})(?:\/(followers|following|follow))?$/);
  if (m) {
    const target = await db.prepare('SELECT * FROM users WHERE username = ?').bind(m[1]).first();
    if (!target || (target.blocked && !isAdmin(env, user))) return E('No such person.', 404);
    const self = user && user.id === target.id;
    if (!m[2] && req.method === 'GET') {
      const visible = self || target.public;
      const isFollowing = user && !self ? !!(await db.prepare('SELECT 1 FROM follows WHERE follower = ? AND followee = ?').bind(user.id, target.id).first()) : false;
      const followsYou = user && !self ? !!(await db.prepare('SELECT 1 FROM follows WHERE follower = ? AND followee = ?').bind(target.id, user.id).first()) : false;
      const act = visible ? (await db.prepare('SELECT a.*, u.username, u.name, u.color, u.avatar_v FROM activity a JOIN users u ON u.id = a.user_id WHERE a.user_id = ? ORDER BY a.created DESC LIMIT 40').bind(target.id).all()).results.map(feedRow) : [];
      return ok({ user: publicUser(target), ...(await counts(db, target.id)), isFollowing, followsYou, self,
        likes: visible ? (await blob(db, 'likes', target.id)).slice(0, 200) : [], artists: visible ? await blob(db, 'artists', target.id) : [], activity: act });
    }
    if ((m[2] === 'followers' || m[2] === 'following') && req.method === 'GET') return ok({ users: await listOf(db, m[2], target.id) });
    if (m[2] === 'follow') {
      if (!user) return need();
      if (self) return E('You can’t follow yourself.');
      if (req.method === 'POST') {
        const r = await db.prepare('INSERT OR IGNORE INTO follows (follower, followee, created) VALUES (?, ?, ?)').bind(user.id, target.id, NOW()).run();
        if (r.meta.changes) await addActivity(db, user.id, 'follow', { id: 'user-' + target.username, username: target.username, name: target.name, color: target.color, avatar: avatarUrl(target) });
      } else if (req.method === 'DELETE') await db.prepare('DELETE FROM follows WHERE follower = ? AND followee = ?').bind(user.id, target.id).run();
      return ok({ ...(await counts(db, target.id)), isFollowing: req.method === 'POST' });
    }
  }
  return E('Not found', 404);
}

export default {
  async fetch(req, env) {
    try { return await handle(req, env); }
    catch (e) { return json({ error: 'Server error' }, 500, req.headers.get('Origin') || ''); }
  },
};
