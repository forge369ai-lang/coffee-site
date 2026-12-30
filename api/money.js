// Household money page API for jaysteenkamp.com/money.
// This repo is public: no figures, names of accounts or passwords belong in it.
// Data is kept in a private Supabase Storage bucket and is only reachable with the
// service key, which lives in Vercel. The browser only ever holds a signed HttpOnly cookie.
//
// Every save writes a NEW numbered file and never overwrites one, so two people saving
// at the same moment can't wipe each other out, and older versions stay as a safety net.
const crypto = require('crypto');

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_KEY || '';
const PASS = process.env.ADMIN_PASSWORD || '';
const BUCKET = 'household-money';
const COOKIE = 'jsm';
const DAYS = 30;
const KEEP = 80;

const COLLECTIONS = ['bills', 'marks', 'incomes', 'extras', 'budgets', 'tx', 'rules', 'debts', 'vehicles', 'fuel', 'goals', 'clients', 'invoices', 'checkins', 'shopping', 'prices', 'loans', 'docs', 'slips'];
const ID = /^[\w:.|-]{1,120}$/;
const SLIP = /^[0-9a-f-]{36}$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const authHeaders = () => ({ apikey: KEY, Authorization: `Bearer ${KEY}` });
async function store(path, opts = {}) {
  return fetch(`${URL_}/storage/v1/${path}`, { ...opts, headers: { ...authHeaders(), ...(opts.headers || {}) } });
}
let bucketReady = false;
async function ensureBucket() {
  if (bucketReady) return;
  const r = await store(`bucket/${BUCKET}`);
  if (r.ok) {
    const b = await r.json();
    if (b.public) throw new Error('Storage bucket is public. Refusing to use it.');
  } else {
    const c = await store('bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
    if (!c.ok) {
      const again = await store(`bucket/${BUCKET}`);
      if (!again.ok) throw new Error('Storage is not available');
      if ((await again.json()).public) throw new Error('Storage bucket is public. Refusing to use it.');
    }
  }
  bucketReady = true;
}
async function readJson(name) {
  const r = await store(`object/authenticated/${BUCKET}/${name}`, { cache: 'no-store' });
  if (r.ok) return r.json();
  const t = await r.text();
  if (r.status === 404 || /not.?found/i.test(t)) return null;
  throw new Error('Could not read storage');
}
// Returns false when the file already exists and overwrite is off.
async function put(name, body, type, overwrite) {
  const r = await store(`object/${BUCKET}/${name}`, { method: 'POST', headers: { 'Content-Type': type, 'x-upsert': overwrite ? 'true' : 'false', 'cache-control': 'max-age=0' }, body });
  if (r.ok) return true;
  const t = await r.text();
  if (!overwrite && (r.status === 409 || /duplicate|already exists/i.test(t))) return false;
  throw new Error('Could not save to storage');
}
const putJson = (n, o, w) => put(n, JSON.stringify(o), 'application/json', w);
async function list(prefix, limit, order) {
  const r = await store(`object/list/${BUCKET}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit, sortBy: { column: 'name', order } }) });
  if (!r.ok) throw new Error('Could not list storage');
  return (await r.json()).map(x => x.name).filter(n => /^\d{9}\.json$/.test(n));
}
const file = v => `state/${String(v).padStart(9, '0')}.json`;
async function latestVersion() {
  const n = await list('state/', 2, 'desc');
  return n.length ? parseInt(n[0], 10) : 0;
}
const blank = () => ({ settings: { payday: 27 }, ...Object.fromEntries(COLLECTIONS.map(c => [c, []])) });
async function load() {
  const v = await latestVersion();
  return { v, state: v ? await readJson(file(v)) || blank() : blank() };
}

/* ---------- logins ---------- */
const secret = () => crypto.createHash('sha256').update('money:' + KEY).digest();
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const same = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const scrypt = (p, salt) => new Promise((ok, no) => crypto.scrypt(p, salt, 64, (e, k) => e ? no(e) : ok(k.toString('base64url'))));
async function makeUser(id, name, password, starter) {
  const salt = crypto.randomBytes(16).toString('base64url');
  return { id, name, salt, hash: await scrypt(password, salt), ver: crypto.randomBytes(8).toString('base64url'), starter: !!starter };
}
function setCookie(res, value, maxAge) {
  res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/api/money; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`);
}
function issue(res, u) {
  const body = [u.id, u.ver, Date.now() + DAYS * 864e5].join('~');
  setCookie(res, Buffer.from(body).toString('base64url') + '.' + sign(body), DAYS * 86400);
}
function whoIs(req, auth) {
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!raw || !auth) return null;
  const [b, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!b || !sig) return null;
  const body = Buffer.from(b, 'base64url').toString();
  if (!same(sig, sign(body))) return null;
  const [id, ver, exp] = body.split('~');
  if (!(Number(exp) > Date.now())) return null;
  const u = auth.users.find(x => x.id === id);
  return u && u.ver === ver ? u : null;
}
// Opening a document needs the password again. That unlock lasts ten minutes and has its own cookie.
const VAULT = 'jsv';
function openVault(res, u) { const body = ['vault', u.id, u.ver, Date.now() + 10 * 60e3].join('~'); res.setHeader('Set-Cookie', `${VAULT}=${Buffer.from(body).toString('base64url')}.${sign(body)}; Path=/api/money; HttpOnly; Secure; SameSite=Strict; Max-Age=600`); }
function vaultOpen(req, u) {
  const raw = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(VAULT + '=')); if (!raw) return false;
  const [b, sig] = raw.slice(VAULT.length + 1).split('.'); if (!b || !sig) return false;
  const body = Buffer.from(b, 'base64url').toString(); if (!same(sig, sign(body))) return false;
  const [k, id, ver, exp] = body.split('~'); return k === 'vault' && id === u.id && ver === u.ver && Number(exp) > Date.now();
}
// Wrong guesses are counted in storage, so the lock holds across every server instance.
async function locked(k) { const f = await readJson(`lock/${k}.json`); return !!(f && f.n >= 8 && Date.now() - f.t < 15 * 60e3); }
async function strike(k) {
  const f = await readJson(`lock/${k}.json`);
  const n = f && Date.now() - f.t < 15 * 60e3 ? f.n + 1 : 1;
  await putJson(`lock/${k}.json`, { n, t: Date.now() }, true);
}
const unstrike = k => putJson(`lock/${k}.json`, { n: 0, t: 0 }, true);
const goodPassword = p => typeof p === 'string' && p.length >= 10 && p.length <= 200;

/* ---------- changes ---------- */
function tidy(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return v.slice(0, 2000);
  if (depth > 4) return null;
  if (Array.isArray(v)) return v.slice(0, 500).map(x => tidy(x, depth + 1));
  if (typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v).slice(0, 80)) if (!BAD_KEYS.has(k) && x !== undefined) o[k.slice(0, 60)] = tidy(x, depth + 1);
    return o;
  }
  return null;
}
function apply(state, ops) {
  for (const op of ops) {
    if (op.op === 'settings') { state.settings = { ...state.settings, ...tidy(op.item || {}) }; continue; }
    if (!COLLECTIONS.includes(op.c)) throw Object.assign(new Error('Unknown list'), { status: 400 });
    const l = state[op.c] || (state[op.c] = []);
    const id = String(op.op === 'del' ? op.id : (op.item && op.item.id) || '');
    if (!ID.test(id)) throw Object.assign(new Error('Bad id'), { status: 400 });
    const i = l.findIndex(x => x.id === id);
    if (op.op === 'del') { if (i >= 0) l.splice(i, 1); }
    else if (op.op === 'put') { const it = tidy(op.item); if (i >= 0) l[i] = { ...l[i], ...it }; else l.push(it); }
    else throw Object.assign(new Error('Unknown change'), { status: 400 });
  }
}
async function commit(ops) {
  for (let i = 0; i < 8; i++) {
    const { v, state } = await load();
    apply(state, ops);
    const day = new Date().toISOString().slice(0, 10);
    const newDay = state.settings.backup !== day;
    state.settings.backup = day;
    if (await putJson(file(v + 1), state, false)) {
      if ((v + 1) % 20 === 0) await prune(v + 1).catch(() => {});
      if (newDay) await putJson(`backup/${day}.json`, state, true).catch(() => {});
      return { v: v + 1, state };
    }
    await new Promise(r => setTimeout(r, 40 + Math.random() * 160));
  }
  throw new Error('The page was busy. Please try again.');
}
async function prune(v) {
  const old = (await list('state/', 100, 'asc')).filter(n => parseInt(n, 10) <= v - KEEP);
  if (old.length) await store(`object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: old.map(n => 'state/' + n) }) });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!URL_ || !KEY || !PASS) return res.status(500).json({ error: 'The page is not connected to its storage yet.' });
  const a = String((req.query && req.query.a) || '');
  const body = typeof req.body === 'string' ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : (req.body || {});
  // Browsers can't add this header from another site without permission.
  if (req.method !== 'GET' && req.headers['x-money'] !== '1') return res.status(403).json({ error: 'forbidden' });
  const post = req.method === 'POST';
  try {
    await ensureBucket();
    const auth = await readJson('auth.json');
    if (a === 'status') return res.status(200).json({ ready: !!auth });

    if (a === 'setup' && post) {
      if (auth) return res.status(409).json({ error: 'Setup is already done. Please log in.' });
      if (await locked('setup')) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      if (!same(body.admin || '', PASS)) { await strike('setup'); return res.status(401).json({ error: 'That admin password is not right.' }); }
      if (!goodPassword(body.jay) || !goodPassword(body.mel)) return res.status(400).json({ error: 'Each password needs at least 10 characters.' });
      if (body.jay === body.mel) return res.status(400).json({ error: 'Please use two different passwords.' });
      const users = [await makeUser('jay', 'Jay', body.jay, false), await makeUser('mel', 'Mel', body.mel, true)];
      if (!await putJson('auth.json', { users }, false)) return res.status(409).json({ error: 'Setup is already done. Please log in.' });
      issue(res, users[0]);
      return res.status(200).json({ ok: true });
    }
    if (a === 'login' && post) {
      const id = String(body.user || '');
      const u = auth && auth.users.find(x => x.id === id);
      if (!u) return res.status(401).json({ error: 'That login is not right.' });
      if (await locked(id)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      if (!same(await scrypt(String(body.password || '').slice(0, 200), u.salt), u.hash)) { await strike(id); return res.status(401).json({ error: 'That password is not right.' }); }
      await unstrike(id);
      issue(res, u);
      return res.status(200).json({ ok: true });
    }
    if (a === 'logout' && post) { setCookie(res, '', 0); return res.status(200).json({ ok: true }); }

    const me = whoIs(req, auth);
    if (!me) return res.status(401).json({ error: 'auth', ready: !!auth });

    if (a === 'password' && post) {
      if (await locked(me.id)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      if (!same(await scrypt(String(body.old || '').slice(0, 200), me.salt), me.hash)) { await strike(me.id); return res.status(401).json({ error: 'Your current password is not right.' }); }
      if (!goodPassword(body.new)) return res.status(400).json({ error: 'Your new password needs at least 10 characters.' });
      const nu = await makeUser(me.id, me.name, body.new, false);
      await putJson('auth.json', { users: auth.users.map(u => u.id === me.id ? nu : u) }, true);
      issue(res, nu);
      return res.status(200).json({ ok: true });
    }
    if (a === 'state') {
      const since = parseInt((req.query && req.query.since) || '0', 10);
      if (since && since === await latestVersion()) return res.status(200).json({ same: true });
      const { v, state } = await load();
      return res.status(200).json({ v, state, me: { id: me.id, name: me.name, starter: me.starter } });
    }
    if (a === 'save' && post) {
      const ops = Array.isArray(body.ops) ? body.ops : [];
      if (!ops.length || ops.length > 3000) return res.status(400).json({ error: 'Nothing to save' });
      return res.status(200).json(await commit(ops));
    }
    if (a === 'slip' && post) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ''));
      if (!m || m[1].length > 2.5e6) return res.status(400).json({ error: 'That photo could not be used.' });
      const buf = Buffer.from(m[1], 'base64');
      if (buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ error: 'That photo could not be used.' });
      const id = crypto.randomUUID();
      await put(`slips/${id}.jpg`, buf, 'image/jpeg', false);
      return res.status(200).json({ id });
    }
    if (a === 'slip') {
      const id = String((req.query && req.query.id) || '');
      if (!SLIP.test(id)) return res.status(400).json({ error: 'Bad id' });
      if (req.method === 'DELETE') {
        const { state } = await load();
        if ((state.tx || []).some(t => t.slip === id)) return res.status(409).json({ error: 'That slip belongs to a payment.' });
        await store(`object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [`slips/${id}.jpg`] }) });
        return res.status(200).json({ ok: true });
      }
      const r = await store(`object/authenticated/${BUCKET}/slips/${id}.jpg`);
      if (!r.ok) return res.status(404).json({ error: 'Not found' });
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      return res.status(200).send(Buffer.from(await r.arrayBuffer()));
    }
    if (a === 'vault' && post) {
      if (await locked(me.id)) return res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
      if (!same(await scrypt(String(body.password || '').slice(0, 200), me.salt), me.hash)) { await strike(me.id); return res.status(401).json({ error: 'That password is not right.' }); }
      await unstrike(me.id); openVault(res, me);
      return res.status(200).json({ ok: true });
    }
    // Documents travel in pieces of up to 3 MB, because one request can only carry about 4 MB.
    if (a === 'doc') {
      const id = String((req.query && req.query.id) || ''), n = parseInt((req.query && req.query.n) || '0', 10);
      if (!SLIP.test(id) || !(n >= 0 && n < 9)) return res.status(400).json({ error: 'Bad id' });
      if (post) {
        const buf = req.body;
        if (!Buffer.isBuffer(buf) || !buf.length || buf.length > 3.2e6) return res.status(400).json({ error: 'That file could not be saved.' });
        if (!await put(`docs/${id}/${n}`, buf, 'application/octet-stream', false)) return res.status(409).json({ error: 'That file is already saved.' });
        return res.status(200).json({ ok: true });
      }
      if (!vaultOpen(req, me)) return res.status(403).json({ error: 'vault' });
      if (req.method === 'DELETE') {
        await store(`object/${BUCKET}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: Array.from({ length: 9 }, (_, i) => `docs/${id}/${i}`) }) });
        return res.status(200).json({ ok: true });
      }
      const r = await store(`object/authenticated/${BUCKET}/docs/${id}/${n}`);
      if (!r.ok) return res.status(404).json({ error: 'That document is no longer stored.' });
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', 'attachment');
      return res.status(200).send(Buffer.from(await r.arrayBuffer()));
    }
    return res.status(404).json({ error: 'Unknown action' });
  } catch (e) {
    if (e.message === 'fetch failed') return res.status(503).json({ error: 'The database is not answering. It may be paused in Supabase.', code: (e.cause && e.cause.code) || '' });
    return res.status(e.status || 500).json({ error: e.message || 'Server error' });
  }
};
