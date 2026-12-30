import { pdfLines, parse, categorise, merchant } from './statements.js';
import { sky } from './sky.js';

/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => crypto.randomUUID();
const R = (n, c = 0) => (n < 0 ? '-' : '') + 'R' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: c, maximumFractionDigits: c });
const money = n => R(n, Math.abs(n) < 1000 && n % 1 ? 2 : 0);
const val = s => { const n = parseFloat(String(s ?? '').replace(/[R\s,]/gi, '')); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; };
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addD = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const gap = (a, b) => Math.round((day(b) - day(a)) / 864e5);
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nice = s => { const d = day(s); return `${d.getDate()} ${MN[d.getMonth()].slice(0, 3)}`; };
const when = s => { const g = gap(today(), s); return g === 0 ? 'today' : g === 1 ? 'tomorrow' : g === -1 ? 'yesterday' : nice(s); };
const sum = (l, f) => l.reduce((a, x) => a + (f(x) || 0), 0);
const by = (f, d = 1) => (a, b) => (f(a) > f(b) ? d : f(a) < f(b) ? -d : 0);

const I = {
  home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', bills: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  budget: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>', plus: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  debts: '<path d="M4 6l6 6 4-3 6 8"/><path d="M20 12v5h-5"/>', fuel: '<path d="M5 21V5a2 2 0 012-2h5a2 2 0 012 2v16M4 21h11M8 8h3"/><path d="M14 11h2a2 2 0 012 2v4a1.5 1.5 0 003 0V9l-3-3"/>',
  shop: '<path d="M3 4h2l2.5 11h10L20 8H6"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="16" cy="19.5" r="1.3"/>', goals: '<path d="M6 21V4M6 4h12l-3 4 3 4H6"/>',
  biz: '<path d="M4 8h16v12H4zM9 8V5h6v3M4 13h16"/>', check: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', file: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  car: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="7.5" cy="17" r="1.6"/><circle cx="16.5" cy="17" r="1.6"/>', doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  l: '<path d="M14 6l-6 6 6 6"/>', r: '<path d="M10 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', cam: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.2"/>', out: '<path d="M14 4h5v16h-5M4 12h10M10 8l4 4-4 4"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };

const STILL = 'money-still';
try { document.documentElement.dataset.still = localStorage.getItem(STILL) || ''; } catch {}
let wake = () => {}; try { wake = sky($('#sky')); } catch {}

/* ================= talking to the server ================= */
async function api(a, body, q = '') {
  const r = await fetch(`/api/money?a=${a}${q}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Money': '1' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong'), { status: r.status, data: j });
  return j;
}
let S = null, V = 0, ME = null, sending = false;
const QK = 'money-unsent';
let queue = (() => { try { return JSON.parse(localStorage.getItem(QK)) || []; } catch { return []; } })();
const keepQ = () => { try { queue.length ? localStorage.setItem(QK, JSON.stringify(queue)) : localStorage.removeItem(QK); } catch {} };
function local(ops) {
  for (const o of ops) {
    if (o.op === 'settings') { S.settings = { ...S.settings, ...o.item }; continue; }
    const l = S[o.c] || (S[o.c] = []), id = o.op === 'del' ? o.id : o.item.id, i = l.findIndex(x => x.id === id);
    if (o.op === 'del') { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = { ...l[i], ...o.item }; else l.push(o.item);
  }
}
const put = (c, item) => ({ op: 'put', c, item }), del = (c, id) => ({ op: 'del', c, id });
function save(ops, msg) { ops = [].concat(ops); local(ops); queue.push(...ops); keepQ(); draw(); if (msg) toast(msg); flush(); }
async function flush() {
  if (sending || !queue.length || !S) return;
  sending = true; const batch = queue.slice(0, 2500);
  try {
    const r = await api('save', { ops: batch });
    queue = queue.slice(batch.length); keepQ(); V = r.v; S = r.state; local(queue); sync();
    if (batch.length > 200) draw();
  } catch (e) {
    if (e.status === 401) return gate(true);
    if (e.status === 400) { queue = queue.slice(batch.length); keepQ(); toast('That change could not be saved.'); await refresh(true); }
    sync(true);
  } finally { sending = false; }
  if (queue.length && navigator.onLine) setTimeout(flush, 4000);
}
const sync = off => { const e = $('#sync'); if (e) { e.className = queue.length || off ? 'off' : ''; e.textContent = queue.length || off ? 'Not saved yet' : 'Saved'; } };
async function refresh(force) {
  try {
    const r = await api('state', null, force ? '' : `&since=${V}`);
    if (r.same) return;
    S = r.state; V = r.v; ME = r.me; local(queue);
    const f = document.activeElement;
    if (!(f && $('#view').contains(f) && /INPUT|SELECT|TEXTAREA/.test(f.tagName))) draw();
  } catch (e) { if (e.status === 401) gate(true); }
}
addEventListener('online', flush);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S) { flush(); refresh(); } });
setInterval(() => { if (!document.hidden && S && !queue.length) refresh(); }, 45000);

/* ================= the month: payday to payday ================= */
const pay = () => S.settings.payday || 27;
const cycOf = s => { const d = day(s), m = d.getDate() >= pay() ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : d; return `${m.getFullYear()}-${pad(m.getMonth() + 1)}`; };
const shift = (c, n) => { const [y, m] = c.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const range = c => { const [y, m] = c.split('-').map(Number); return [iso(new Date(y, m - 2, pay())), iso(new Date(y, m - 1, pay() - 1))]; };
const due = (b, c) => { const [y, m] = c.split('-').map(Number), M = b.day >= pay() ? m - 2 : m - 1, last = new Date(y, M + 1, 0).getDate(); return iso(new Date(y, M, Math.min(b.day || 1, last))); };
const amt = (b, c) => b.once ? (b.once === c ? b.amount : 0) : (b.from && c < b.from) || (b.to && c > b.to) ? 0 : b.months && b.months[c] !== undefined && b.months[c] !== null ? b.months[c] : b.amount;
const inC = (l, c) => { const [a, b] = range(c); return l.filter(x => x.date >= a && x.date <= b); };
const mark = (id, c) => S.marks.find(m => m.id === `${c}:${id}`);
function month(c) {
  const bills = S.bills.map(b => ({ b, amount: amt(b, c), due: due(b, c), m: mark(b.id, c) })).filter(x => x.amount || x.m).sort(by(x => x.due + x.b.name));
  const inc = S.incomes.map(b => ({ b, amount: amt(b, c), due: due(b, c), m: mark(b.id, c) })).filter(x => x.amount || x.m).sort(by(x => x.due));
  const tx = inC(S.tx, c), buds = S.budgets.map(g => { const l = tx.filter(t => t.cat === g.id); return { g, limit: amt(g, c), spent: sum(l, t => t.amount), n: l.length }; });
  const extra = sum(inC(S.extras, c), x => x.amount);
  const real = x => x.m ? x.m.amount ?? x.amount : x.amount;
  const o = { bills, inc, tx, buds, extra, billTotal: sum(bills, real), billPaid: sum(bills.filter(x => x.m), real), income: sum(inc, real) + extra, got: sum(inc.filter(x => x.m), real) + extra, limit: sum(buds, x => x.limit), spent: sum(buds, x => x.spent) };
  o.toPay = o.billTotal - o.billPaid; o.left = o.limit - o.spent; o.plan = o.income - o.billTotal - Math.max(o.limit, o.spent);
  const [a, b] = range(c), t = today(); o.a = a; o.z = b; o.days = gap(a, b) + 1;
  o.dayNo = t < a ? 0 : t > b ? o.days : gap(a, t) + 1; o.daysLeft = t > b ? 0 : t < a ? o.days : gap(t, b) + 1;
  o.todaySpent = sum(tx.filter(x => x.date === t && S.budgets.some(g => g.id === x.cat)), x => x.amount);
  // Can the money actually available last to payday? Room on the overdraft, plus pay still to come, less bills still to go.
  const od = S.debts.find(d => d.id === 'overdraft');
  if (od && od.limit && od.date && c === cycOf(t) && gap(od.date, t) <= 14) {
    const since = d => d > od.date, room = od.limit - od.balance - sum(S.tx.filter(x => x.src === 'hand' && !x.acc && since(x.date) && x.cat !== 'transfer'), x => x.amount) - sum(o.bills.filter(x => x.m && since(x.m.date)), real) + sum(o.inc.filter(x => x.m && since(x.m.date)), real) + sum(S.extras.filter(x => since(x.date)), x => x.amount);
    const come = sum(o.inc.filter(x => !x.m), x => x.amount); o.cash = { room, come, bills: o.toPay, end: room + come - o.toPay, date: od.date }; o.tight = o.cash.end < o.left;
    if (o.tight) o.left = o.cash.end;
  }
  o.safe = o.daysLeft ? (o.left + o.todaySpent) / o.daysLeft - o.todaySpent : 0;
  return o;
}
const catName = c => S.budgets.find(b => b.id === c)?.name || ({ transfer: 'Own accounts', income: 'Money in', fees: 'Bank fees and interest' }[c]) || (c?.startsWith('bill:') ? S.bills.find(b => 'bill:' + b.id === c)?.name || 'Bill' : 'Other');

/* ================= drawing ================= */
const TABS = [['home', 'Home'], ['bills', 'Bills'], ['budget', 'Budget'], ['debts', 'Debts'], ['slips', 'Slips', 'cam'], ['finance', 'Finance', 'car'], ['documents', 'Documents', 'doc'], ['shopping', 'Shopping', 'shop'], ['fuel', 'Fuel'], ['goals', 'Goals'], ['business', 'Business', 'biz'], ['checkin', 'Check-in', 'check'], ['import', 'Statements', 'file'], ['settings', 'Settings', 'set']];
const MAIN = ['home', 'bills', 'budget'];
let cyc = null, sub = {};
const tab = () => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) || h === 'more' ? h : 'home'; };
function draw() {
  if (!S) return;
  if (!cyc) cyc = cycOf(today());
  const t = tab(), b = ([k, n, i]) => `<button data-go="${k}" class="${MAIN.includes(k) ? '' : 'd'}" ${k === t ? 'aria-current="page"' : ''}>${ic(i || k)}<span>${n}</span></button>`;
  $('#nav').innerHTML = `<b class="logo d">Steenkamp</b>${b(TABS[0])}${b(TABS[1])}<button class="plus" data-act="add">${ic('plus')}<span>Add spending</span></button>${b(TABS[2])}<button class="more" data-go="more" ${!MAIN.includes(t) ? 'aria-current="page"' : ''}>${ic('more')}<span>More</span></button>${TABS.slice(3).map(b).join('')}`;
  const [a, z] = range(cyc), [y, m] = cyc.split('-').map(Number), showC = ['home', 'bills', 'budget', 'fuel', 'business'].includes(t);
  $('#top').innerHTML = showC ? `<div class="cyc"><button class="ib" data-act="prev" aria-label="Previous month">${ic('l')}</button><div><b>${MN[m - 1]} ${y}</b><small>${nice(a)} to ${nice(z)}</small></div><button class="ib" data-act="next" aria-label="Next month">${ic('r')}</button>${cyc !== cycOf(today()) ? '<button class="btn s quiet" data-act="now">This month</button>' : ''}</div><span id="sync"></span>` : `<div class="cyc" style="padding-left:2px"></div><span id="sync"></span>`;
  $('#top').className = showC ? '' : 'bare';
  sync();
  $('#view').innerHTML = VIEWS[t]();
}
addEventListener('hashchange', () => { draw(); scrollTo(0, 0); $('#view').focus({ preventScroll: true }); });

const pt = (r, deg) => [200 + r * Math.sin(deg * Math.PI / 180), 200 - r * Math.cos(deg * Math.PI / 180)].map(n => n.toFixed(1)).join(' ');
const arc = (r, a, b) => { if (b - a >= 359.9) b = a + 359.9; return `M${pt(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${pt(r, b)}`; };
function dial(o) {
  const T = o.dayNo / o.days * 360, F = o.limit ? o.spent / o.limit : 0, M = Math.min(F, 1) * 360, ahead = M > T + 4;
  let k = ''; for (let i = 0; i < o.days; i++) { const g = i / o.days * 360, big = i % 7 === 0; k += `<path d="M${pt(big ? 166 : 172, g)}L${pt(182, g)}" stroke="var(--lume)" stroke-opacity="${i < o.dayNo ? 1 : .38}" stroke-width="${big ? 5 : 2.4}"/>`; }
  const safe = Math.floor(o.safe), over = o.limit - o.spent < 0;
  const say = !o.limit ? 'Set your budget limits to start the dial.' : o.dayNo === 0 ? 'This month has not started yet.' : !o.daysLeft ? (over ? `You went ${R(o.spent - o.limit)} over this month.` : `You finished with ${R(o.limit - o.spent)} to spare.`) : o.tight && !over && o.left < 0 ? `Bills will use up more than you have. You are ${R(-o.left)} short before payday.` : o.tight && !over ? `Your budget says more, but this is what the bank can carry until payday.` : !o.spent ? 'Nothing logged yet this month. Add what you spend as you go.' : over ? `You are ${R(o.spent - o.limit)} over the limit for this month.` : ahead ? 'Spending is running faster than the month. Ease off for a few days.' : 'Spending is behind the calendar. You are on track.';
  const short = o.tight && !over, mid = o.daysLeft && o.dayNo ? ['Safe to spend today', safe > 0 ? R(safe) : 'R0'] : [over ? 'Over by' : 'Left', R(Math.abs(o.limit - o.spent))];
  return `<section class="dialcard" aria-label="Spending dial"><svg viewBox="0 0 400 400" role="img" aria-label="${esc(mid.join(' ') + '. ' + say)}"><defs><radialGradient id="dg"><stop offset="0" stop-color="#1C6C93" stop-opacity=".62"/><stop offset=".62" stop-color="#0C3450" stop-opacity=".66"/><stop offset="1" stop-color="#061726" stop-opacity=".82"/></radialGradient><filter id="gl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter></defs><circle cx="200" cy="200" r="189" fill="url(#dg)" stroke="var(--beam)" stroke-opacity=".55" stroke-width="1.5"/><circle cx="200" cy="200" r="189" fill="none" stroke="var(--beam)" stroke-opacity=".5" stroke-width="4" filter="url(#gl)"/><g class="orbit"><circle cx="200" cy="200" r="124" fill="none" stroke="var(--beam)" stroke-opacity=".34" stroke-dasharray="2 9"/><circle cx="200" cy="76" r="3.5" fill="var(--beam)"/><circle cx="307.4" cy="262" r="2.5" fill="var(--beam)" fill-opacity=".7"/></g>${k}
  <path d="${arc(148, 0, 359.9)}" fill="none" stroke="#020910" stroke-opacity=".6" stroke-width="12"/>
  ${M > 1 ? `<path d="${arc(148, 0, M)}" fill="none" stroke="var(--${over ? 'bad' : ahead ? 'warn' : 'ok'})" stroke-width="12" opacity=".8" filter="url(#gl)"/><path d="${arc(148, 0, M)}" fill="none" stroke="var(--${over ? 'bad' : ahead ? 'warn' : 'ok'})" stroke-width="12"/>` : ''}
  <g class="hand" style="transform:rotate(${T.toFixed(1)}deg);transform-origin:200px 200px"><path d="M200 12l9 0-9 19-9-19z" fill="var(--lume)"/><path d="M200 31V74" stroke="var(--lume)" stroke-width="3"/></g>
  <g class="hand" style="transform:rotate(${M.toFixed(1)}deg);transform-origin:200px 200px"><path d="M200 40V98" stroke="var(--hand)" stroke-width="9" stroke-linecap="round" filter="url(#gl)"/><path d="M200 40V98" stroke="var(--hand)" stroke-width="6" stroke-linecap="round"/></g>
  <text x="200" y="164" text-anchor="middle" fill="#C4D6DF" font-size="16">${mid[0]}</text><text x="200" y="217" text-anchor="middle" fill="var(--lume)" font-weight="700" font-size="${mid[1].length > 7 ? 40 : 50}">${mid[1]}</text><text x="200" y="250" text-anchor="middle" fill="#C4D6DF" font-size="15">${o.daysLeft && o.dayNo ? `${R(Math.max(0, o.left))} for ${o.daysLeft} day${o.daysLeft > 1 ? 's' : ''}` : `of ${R(o.limit)}`}</text></svg>
  <p>${say}</p><p class="small" style="color:#C4D6DF"><b style="color:var(--hand)">Orange</b> is money spent. <b>White</b> is the day of the month.</p></section>`;
}
const billRow = (x, c) => { const late = !x.m && x.due < today(); return `<li class="${x.m ? 'done' : ''}"><button class="tick" data-act="tick" data-id="${esc(x.b.id)}" data-c="${c}" aria-pressed="${!!x.m}" aria-label="${x.m ? 'Mark as not paid' : 'Mark as paid'}: ${esc(x.b.name)}">${ic('ok')}</button><button class="t" data-act="bill" data-id="${esc(x.b.id)}"><b>${esc(x.b.name)}</b><small class="${late ? 'bad' : ''}">${x.m ? `Paid by ${esc(x.m.who)} on ${nice(x.m.date)}` : late ? `Was due ${when(x.due)}` : `Due ${when(x.due)}`}${x.b.note ? `<br><span class="soft">${esc(x.b.note)}</span>` : ''}</small></button><div class="a num"><span>${money(x.m?.amount ?? x.amount)}</span></div></li>`; };
const bar = (f, mk) => `<div class="barw"><div class="bar"><i class="${f > 1 ? 'bad' : f > (mk ?? .85) + .04 ? 'warn' : ''}" style="width:${Math.min(100, Math.max(0, f * 100))}%"></i></div>${mk !== undefined ? `<u style="left:${Math.min(99.6, mk * 100)}%"></u>` : ''}</div>`;
const good = f => `<div class="bar"><i style="width:${Math.min(100, Math.max(0, f * 100))}%"></i></div>`;
const budRow = (x, o) => { const f = x.limit ? x.spent / x.limit : x.spent ? 2 : 0, l = x.limit - x.spent; return `<button class="bud" data-act="bud" data-id="${esc(x.g.id)}"><span class="l"><b>${esc(x.g.name)}</b><span class="num ${l < 0 ? 'bad' : ''}">${l < 0 ? `${R(-l)} over` : `${R(l)} left`}</span></span>${bar(f, o.dayNo / o.days)}<span class="small soft num">${R(x.spent)} of ${R(x.limit)}</span></button>`; };
const debtNow = d => d.balance || 0, totalDebt = () => sum(S.debts, debtNow);
const empty = (t, a, l) => `<div class="empty"><p>${t}</p>${a ? `<button class="btn s" data-act="${a}">${l}</button>` : ''}</div>`;
const head = (h, p, b = '') => `<div class="head"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="row">${b}</div></div>`;
const btn = (a, l, c = '', d = '') => `<button class="btn ${c}" data-act="${a}" ${d}>${l}</button>`;

const VIEWS = {
  home() {
    const o = month(cyc);
    if (!S.bills.length && !S.budgets.length) return head('Welcome', 'Load your starting numbers and the page fills itself in.') + `<div class="card"><p>Use the start file Claude gave you. It has your bills, budget and debts in it.</p><p style="margin-top:14px">${btn('pickfile', 'Load start file', 'go')}</p></div>`;
    const open = o.bills.filter(x => !x.m), next = open.slice(0, 4), lc = lastCheck(), needCheck = !lc || gap(lc.date, today()) >= 7, pin = o.inc.filter(x => !x.m);
    const tight = [...o.buds].filter(x => x.spent || x.limit).sort(by(x => x.limit ? x.spent / x.limit : 0, -1)).slice(0, 3);
    const old = S.settings.first && cyc < S.settings.first;
    return `${old ? '<div class="note"><p><b>From before you started this page.</b> It only shows what is in the statements you loaded, so some bills and spending may be missing.</p></div>' : ''}${ME.starter ? `<div class="note"><p><b>Welcome, ${esc(ME.name)}.</b> You are using a starter password. Please choose your own.</p>${btn('pass', 'Choose password', 's go')}</div>` : ''}
    <div class="snap">${btn('snap', ic('cam') + 'Take a slip photo', 'go')}${(S.slips || []).length ? `<button class="btn" data-go="slips">${S.slips.length} slip${S.slips.length > 1 ? 's' : ''} to finish</button>` : ''}</div>
    <div class="cock"><div class="col">${dial(o)}<section class="card o4"><div class="ch"><h2>Budgets to watch</h2><button class="btn s quiet" data-go="budget">See all</button></div>${tight.map(x => budRow(x, o)).join('') || empty('No budget limits yet.')}</section><section class="card o6"><div class="ch"><div><h2>Weekly check-in</h2><p class="soft small">${lc ? `Last done ${when(lc.date)}` : 'Ten minutes together, once a week.'}</p></div><button class="btn s ${needCheck ? 'go' : ''}" data-go="checkin">${needCheck ? 'Start' : 'Open'}</button></div></section></div><div class="col">${o.cash ? `<section class="card o1"><h2>Will it last to payday?</h2><div class="flow num"><div><span>Free in the bank, ${nice(o.cash.date)}</span><span>${R(o.cash.room)}</span></div>${o.cash.come ? `<div><span>Pay still to come</span><span>${R(o.cash.come)}</span></div>` : ''}<div><span>Bills still to go</span><span>-${R(o.cash.bills)}</span></div><div class="${o.cash.end < o.limit - o.spent ? 'bad' : 'ok'}"><span>${o.cash.end < 0 ? 'Short before any spending' : `For ${o.daysLeft} days of spending`}</span><span>${R(Math.abs(o.cash.end))}</span></div></div><p class="soft small" style="margin-top:12px">${o.cash.end < o.limit - o.spent ? `The budget plans for ${R(o.limit - o.spent)} more, so spend less or bring in ${R(o.limit - o.spent - Math.max(0, o.cash.end) + Math.max(0, -o.cash.end))}.` : 'That covers the rest of your budget.'} The free amount is overdraft space, not savings.</p></section>` : ''}<section class="card o3"><h2>This month's plan</h2><div class="flow num"><div><span>Money in</span><span>${R(o.income)}</span></div><div><span>Bills</span><span>-${R(o.billTotal)}</span></div><div><span>Everyday spending</span><span>-${R(Math.max(o.limit, o.spent))}</span></div><div class="${old || (o.tight && o.plan >= 0) ? '' : o.plan < 0 ? 'bad' : 'ok'}"><span>${old ? 'Difference so far' : o.tight && o.plan >= 0 ? 'Left on paper' : o.plan < 0 ? 'Short by' : 'Left to attack debt'}</span><span>${old ? R(o.plan) : R(Math.abs(o.plan))}</span></div></div>${!old && o.tight && o.plan >= 0 ? '<p class="soft small" style="margin-top:12px">This is not spare cash. Some of this month\'s pay was already used before the month began.</p>' : ''}</section><section class="card o2"><div class="ch"><h2>Next up</h2><button class="btn s quiet" data-go="bills">See all</button></div>${pin.length ? `<ul class="list">${pin.map(x => `<li><button class="tick" data-act="tick" data-id="${esc(x.b.id)}" data-c="${cyc}" aria-pressed="false" aria-label="Mark as received: ${esc(x.b.name)}">${ic('ok')}</button><div class="t"><b>${esc(x.b.name)}</b><small>Money in, expected ${when(x.due)}</small></div><div class="a num ok">+${R(x.amount)}</div></li>`).join('')}</ul>` : ''}${next.length ? `<ul class="list">${next.map(x => billRow(x, cyc)).join('')}</ul>${open.length > 4 ? `<p class="soft small">and ${open.length - 4} more. ${R(o.toPay)} still to pay in total.</p>` : ''}` : old ? `<p class="soft">${o.bills.length} bills found on your statements.</p>` : '<p class="ok">Every bill for this month is paid.</p>'}</section><section class="card o5"><div class="ch"><h2>Total debt</h2><button class="btn s quiet" data-go="debts">See debts</button></div><p class="big num">${R(totalDebt())}</p>${debtChart(true)}</section></div></div>`;
  },
  bills() {
    const o = month(cyc), un = o.bills.filter(x => !x.m), ok = o.bills.filter(x => x.m), late = un.filter(x => x.due < today()), soon = un.filter(x => x.due >= today());
    const sec = (h, l) => l.length ? `<section class="card"><h2>${h}</h2><ul class="list">${l.map(x => billRow(x, cyc)).join('')}</ul></section>` : '';
    return head(`${R(o.toPay)} still to pay`, `${R(o.billPaid)} of ${R(o.billTotal)} paid`, btn('newbill', 'Add a bill')) + `${good(o.billTotal ? o.billPaid / o.billTotal : 0)}
    <div class="two"><div class="stack">${sec('Overdue', late)}${sec('Coming up', soon)}${!un.length && !(S.settings.first && cyc < S.settings.first) ? '<section class="card"><p class="ok">Every bill for this month is paid.</p></section>' : ''}</div><div class="stack"><section class="card"><div class="ch"><h2>Money in</h2>${btn('newinc', 'Add', 's quiet')}</div><ul class="list">${o.inc.map(x => `<li class="${x.m ? 'done' : ''}"><button class="tick" data-act="tick" data-id="${esc(x.b.id)}" data-c="${cyc}" aria-pressed="${!!x.m}" aria-label="Received: ${esc(x.b.name)}">${ic('ok')}</button><button class="t" data-act="inc" data-id="${esc(x.b.id)}"><b>${esc(x.b.name)}</b><small>${x.m ? `Received ${nice(x.m.date)}` : `Expected ${when(x.due)}`}</small></button><div class="a num">${money(x.m?.amount ?? x.amount)}</div></li>`).join('')}${inC(S.extras, cyc).map(x => `<li><button class="t" data-act="extra" data-id="${x.id}"><b>${esc(x.note || 'Extra money')}</b><small>${nice(x.date)}</small></button><div class="a num">${money(x.amount)}</div></li>`).join('')}</ul></section>${sec('Paid', ok)}</div></div>`;
  },
  budget() {
    const o = month(cyc), f = sub.cat || '', q = (sub.q || '').toLowerCase(), cats = S.budgets.map(b => b.id);
    const l = o.tx.filter(t => f ? t.cat === f : f === '' ? cats.includes(t.cat) : true).filter(t => !q || (t.note || '').toLowerCase().includes(q)).sort(by(t => t.date, -1));
    const who = ['Jay', 'Mel'].map(w => [w, sum(o.tx.filter(t => t.who === w && cats.includes(t.cat)), t => t.amount)]);
    return head(o.spent > o.limit ? `${R(o.spent - o.limit)} over budget` : `${R(o.limit - o.spent)} left in the budget`, `${R(o.spent)} spent of ${R(o.limit)}. The bright line shows where the month is.${o.tight ? ` But the bank can only carry ${R(Math.max(0, o.left))} of it.` : ''}`, btn('newbud', 'Add a category')) + `<div class="two"><section class="card">${o.buds.map(x => budRow(x, o)).join('') || empty('No categories yet.', 'newbud', 'Add a category')}</section><section class="card"><div class="ch"><h2>Spending</h2><span class="soft small num">${who.map(w => `${w[0]} ${R(w[1])}`).join(', ')}</span></div><div class="tabs">${[['', 'All'], ...S.budgets.map(b => [b.id, b.name]), ['fees', 'Bank fees'], ['transfer', 'Own accounts']].map(([k, n]) => `<button data-act="cat" data-id="${esc(k)}" aria-pressed="${k === f}">${esc(n)}</button>`).join('')}</div>${l.length ? `<ul class="list">${l.slice(0, sub.all ? 2000 : 40).map(txRow).join('')}</ul>${l.length > 40 && !sub.all ? btn('all', `Show all ${l.length}`, 's quiet') : ''}` : empty('Nothing here yet this month.', 'add', 'Add spending')}</section></div>`;
  },
  debts() {
    const extra = S.settings.extraDebt || 0, p = payoff(extra), p0 = payoff(0);
    const line = p.months >= 600 ? 'At the current payments these debts never reach zero.' : `Debt-free in about ${dur(p.months)}, around ${p.label}${extra ? `, paying ${R(extra)} extra a month` : ''}.`;
    return head(`${R(totalDebt())} to go`, S.debts.some(d => d.min) ? line : 'Add your debts to see the finish line.', btn('newdebt', 'Add a debt')) + `
    <section class="card" style="margin-bottom:16px"><div class="two" style="align-items:center"><div>${debtChart()}</div><div class="stack"><label class="f"><span>Extra money each month towards debt</span><input type="range" min="0" max="15000" step="250" value="${extra}" id="extra" style="accent-color:var(--hand);width:100%;height:36px"></label><p class="big num" id="exv">${R(extra)}</p><p id="exs">${extraSay(p, p0, extra)}</p></div></div></section>
    <div class="debts">${[...S.debts].sort(by(debtNow, -1)).map(d => { const u = d.limit ? d.balance / d.limit : 0; return `<section class="card"><div class="ch" style="margin:0"><h2>${esc(d.name)}</h2>${btn('debt', 'Edit', 's quiet', `data-id="${d.id}"`)}</div>${d.limit ? meter(u) : ''}<div><p class="big num">${R(d.balance)}</p><p class="soft small">${d.limit ? `${R(Math.max(0, d.limit - d.balance))} free of ${R(d.limit)}` : 'still owed'}${d.rate ? `, ${d.rate}% interest` : ''}</p>${d.note ? `<p class="soft small">${esc(d.note)}</p>` : ''}<p class="soft small">Updated ${d.date ? when(d.date) : 'never'}</p></div>${btn('bal', 'Update balance', 's', `data-id="${d.id}"`)}</section>`; }).join('')}</div>${S.debts.filter(d => d.stm?.length).map(stmTable).join('')}<p class="soft small" style="margin-top:16px">Dates are estimates. They assume no new borrowing and today's interest rates.</p>`;
  },
  slips() {
    const w = [...(S.slips || [])].sort(by(x => x.at, -1)), l = S.tx.filter(t => t.slip).sort(by(t => t.date, -1)), pic = id => `<img loading="lazy" alt="" src="/api/money?a=slip&id=${esc(id)}">`;
    return head('Slips', 'Take the photo now, while you have the slip. You can fill in the amount later.', btn('snap', ic('cam') + 'Take a photo', 'go') + btn('gallery', 'Choose photos')) + `<div class="stack">${w.length ? `<section class="card"><h2>Still need an amount</h2><div class="slips">${w.map(x => `<button data-act="fillslip" data-id="${esc(x.id)}">${pic(x.id)}<b>Add amount</b><small>${esc(x.who)}, ${nice(x.date)}</small></button>`).join('')}</div></section>` : ''}<section class="card"><h2>Saved slips</h2>${l.length ? `<div class="slips">${l.slice(0, sub.all ? 2000 : 24).map(t => `<button data-act="tx" data-id="${esc(t.id)}">${pic(t.slip)}<b class="num">${money(t.amount)}</b><small>${esc(t.note || catName(t.cat))}, ${nice(t.date)}</small></button>`).join('')}</div>${l.length > 24 && !sub.all ? btn('all', `Show all ${l.length}`, 's quiet') : ''}` : empty('No slips saved yet.')}</section></div>`;
  },
  finance() {
    const l = S.loans || [], T = sum(l, x => loan(x).owe), P = sum(l, x => x.instalment);
    return head(l.length ? `${R(T)} financed` : 'Finance', l.length ? `${R(P)} a month in instalments. This is counted apart from your cards and overdraft.` : 'Cars, a home, or anything else on instalments.', btn('newloan', 'Add financing')) + (l.length ? `<div class="stack">${l.map(loanCard).join('')}</div>` : `<section class="card">${empty('Nothing here yet.', 'newloan', 'Add financing')}</section>`);
  },
  documents() {
    const l = [...(S.docs || [])].sort(by(d => d.date || d.at, -1)), owners = ['Jay', 'Mel'], have = l.filter(d => picks.has(d.id));
    const chk = owners.map(w => `<section class="card"><h2>${w}'s FICA pack</h2><ul class="list">${FICA.map(([k, n, need, old]) => { const f = l.filter(d => d.kind === k && (d.who === w || d.who === 'Both')), ok = f.filter(d => !old || !d.date || gap(d.date, today()) <= old), good = ok.length >= need; return `<li><span class="dot ${good ? 'y' : ''}">${good ? ic('ok') : ''}</span><div class="t"><b>${n}</b><small class="${good ? '' : f.length ? 'bad' : ''}">${good ? (need > 1 ? `${ok.length} recent ones` : 'Ready') : f.length ? (need > 1 ? `${ok.length} of ${need} recent ones` : 'Older than three months') : 'Not added yet'}</small></div></li>`; }).join('')}</ul><div class="row" style="margin-top:12px">${btn('pack', 'Download pack', 's', `data-id="${w}"`)}</div></section>`).join('');
    const group = [...new Set([...KINDS.map(k => k[0]), 'other'])].map(k => [k, l.filter(d => d.kind === k)]).filter(g => g[1].length);
    return head('Documents', 'Get to them from anywhere. Your password is asked again before anything opens.', btn('updoc', 'Add documents', 'go') + (have.length ? btn('dlpick', `Download ${have.length}`) : '')) + `<div class="two" style="margin-bottom:16px">${chk}</div>${group.length ? `<div class="stack">${group.map(([k, g]) => `<section class="card"><h2>${KINDS.find(x => x[0] === k)?.[1] || 'Other'}</h2><ul class="list">${g.map(d => `<li><label class="pick"><input type="checkbox" data-pick="${d.id}" ${picks.has(d.id) ? 'checked' : ''} aria-label="Choose ${esc(d.name)}"></label><button class="t" data-act="doc" data-id="${d.id}"><b>${esc(d.name)}</b><small>${esc(d.who)}${d.date ? `, ${nice(d.date)} ${d.date.slice(0, 4)}` : ''}, ${size(d.size)}</small></button>${btn('dl', 'Download', 's', `data-id="${d.id}"`)}</li>`).join('')}</ul></section>`).join('')}</div>` : ''}`;
  },
  shopping() {
    const l = [...S.shopping].sort(by(x => (x.done ? '1' : '0') + x.at)), tot = sum(l, x => x.price * x.qty), inT = sum(l.filter(x => x.done), x => x.price * x.qty), c = cycOf(today()), g = month(c).buds.find(x => x.g.id === 'groceries'), left = g ? g.limit - g.spent : null;
    return head(`${R(inT, 2)} in the trolley`, `${R(tot, 2)} for the whole list${left !== null ? `. ${left < 0 ? `Groceries are ${R(-left)} over` : `${R(left)} left for groceries`} this month` : ''}`, l.some(x => x.done) ? btn('checkout', 'Done shopping', 'go') : '') + `<section class="card"><form id="shopadd" class="row" style="margin-bottom:8px"><input class="in" name="name" placeholder="What do you need?" aria-label="Item" list="known" required autocomplete="off" style="flex:3 1 220px"><input class="in num" name="price" placeholder="Price" aria-label="Price" inputmode="decimal" style="flex:1 1 90px;width:90px"><button class="btn go">Add</button><datalist id="known">${S.prices.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></form>${left !== null && tot > left ? '<p class="warn">This list costs more than you have left for groceries.</p>' : ''}${l.length ? `<ul class="list">${l.map(x => `<li class="${x.done ? 'done' : ''}"><button class="tick" data-act="troll" data-id="${x.id}" aria-pressed="${!!x.done}" aria-label="In the trolley: ${esc(x.name)}">${ic('ok')}</button><button class="t" data-act="item" data-id="${x.id}"><b>${esc(x.name)}</b><small>${x.qty > 1 ? `${x.qty} at ${R(x.price, 2)}` : x.price ? 'Tap to change' : 'No price yet'}</small></button><div class="a num">${x.price ? R(x.price * x.qty, 2) : ''}</div></li>`).join('')}</ul>` : empty('Your list is empty. Prices are remembered for next time.')}</section>`;
  },
  fuel() {
    const l = [...S.fuel].sort(by(x => x.date + String(x.odo).padStart(8, '0'), -1)), m = inC(S.fuel, cyc), st = fuelStats();
    return head(`${R(sum(m, x => x.total))} on fuel`, `${sum(m, x => x.litres).toFixed(1)} litres this month`, btn('newfuel', 'Log a fill-up', 'go') + btn('newcar', 'Add a vehicle', 'quiet')) + `<div class="debts" style="margin-bottom:16px">${S.vehicles.map(v => { const s = st[v.id] || {}; return `<section class="card"><h2>${esc(v.name)}</h2><p class="big num">${s.kmpl ? s.kmpl.toFixed(1) : '-'} <span class="soft small">km per litre</span></p><p class="soft">${s.cpk ? `${R(s.cpk, 2)} a km. Last reading ${s.odo.toLocaleString('en-US')} km.` : 'Two full tanks are needed to work this out.'}</p></section>`; }).join('') || `<section class="card">${empty('Add your vehicle first.', 'newcar', 'Add a vehicle')}</section>`}</div><section class="card"><h2>Fill-ups</h2>${l.length ? `<ul class="list">${l.map(x => `<li><button class="t" data-act="fuelrow" data-id="${x.id}"><b>${nice(x.date)}${x.station ? `, ${esc(x.station)}` : ''}</b><small>${esc(S.vehicles.find(v => v.id === x.vehicle)?.name || '')}${x.odo ? `, ${x.odo.toLocaleString('en-US')} km` : ''}</small></button><div class="a num">${R(x.total)}<small>${x.litres.toFixed(1)} litres at ${R(x.total / x.litres, 2)}</small></div></li>`).join('')}</ul>` : empty('No fill-ups yet. Each one is added to your fuel budget too.')}</section>`;
  },
  goals() {
    return head('Goals', 'What all of this is for.', btn('newgoal', 'Add a goal')) + `<div class="debts">${S.goals.map(g => { const s = goalSaved(g), f = g.target ? s / g.target : 0, m = g.by && g.by > today() ? Math.max(1, Math.round(gap(today(), g.by) / 30.4)) : 0; return `<section class="card"><div class="ch" style="margin:0"><h2>${esc(g.name)}</h2>${btn('goal', 'Edit', 's quiet', `data-id="${g.id}"`)}</div>${g.note ? `<p class="soft small">${esc(g.note)}</p>` : ''}<p class="big num">${R(s)}</p><div class="bar"><i style="width:${Math.min(100, f * 100)}%"></i></div><p class="soft small num">of ${R(g.target)}${f >= 1 ? '. Done!' : m ? `. About ${R((g.target - s) / m)} a month to make it by ${MN[day(g.by).getMonth()]} ${g.by.slice(0, 4)}` : ''}</p>${g.room ? '<p class="soft small">Works itself out from your overdraft balance.</p>' : btn('addgoal', 'Add money', 's', `data-id="${g.id}"`)}</section>`; }).join('') || `<section class="card">${empty('No goals yet.')}</section>`}</div>`;
  },
  business() {
    const mr = sum(S.clients.filter(c => c.status === 'Active'), c => c.monthly), owe = S.invoices.filter(i => !i.paid).sort(by(i => i.due)), got = S.invoices.filter(i => i.paid && cycOf(i.paid) === cyc), T = S.settings.bizTarget || 10000, now = sum(got, i => i.amount);
    return head(`${R(now)} earned this month`, `Target ${R(T)}. ${now >= T ? 'Target reached.' : `${R(T - now)} to go.`}`, btn('newinv', 'Add money owed', 'go') + btn('newclient', 'Add a client')) + `${good(now / T)}<div class="two"><section class="card"><h2>Owed to you: ${R(sum(owe, i => i.amount))}</h2>${owe.length ? `<ul class="list">${owe.map(i => `<li><button class="tick" data-act="invpaid" data-id="${i.id}" aria-pressed="false" aria-label="Mark as paid: ${esc(i.desc)}">${ic('ok')}</button><button class="t" data-act="inv" data-id="${i.id}"><b>${esc(S.clients.find(c => c.id === i.client)?.name || i.desc)}</b><small class="${i.due < today() ? 'bad' : ''}">${esc(i.desc)}, ${i.due < today() ? 'was due' : 'due'} ${when(i.due)}</small></button><div class="a num">${R(i.amount)}</div></li>`).join('')}</ul>` : empty('Nobody owes you anything right now.')}${got.length ? `<h2 style="margin-top:18px">Paid this month</h2><ul class="list">${got.map(i => `<li class="done"><button class="t" data-act="inv" data-id="${i.id}"><b>${esc(S.clients.find(c => c.id === i.client)?.name || i.desc)}</b><small>${esc(i.desc)}, ${nice(i.paid)}</small></button><div class="a num">${R(i.amount)}</div></li>`).join('')}</ul>` : ''}</section><section class="card"><h2>Clients: ${R(mr)} every month</h2>${S.clients.length ? `<ul class="list">${S.clients.map(c => `<li><button class="t" data-act="client" data-id="${c.id}"><b>${esc(c.name)}</b><small>${esc(c.status)}${c.setup ? `, setup ${R(c.setup)}` : ''}</small></button><div class="a num">${c.monthly ? `${R(c.monthly)}<small>a month</small>` : ''}</div></li>`).join('')}</ul>` : empty('Add clients and people you are talking to.', 'newclient', 'Add a client')}</section></div>`;
  },
  checkin() {
    const l = [...S.checkins].sort(by(x => x.date, -1)), st = streak();
    return head('Weekly check-in', st ? `${st} week${st > 1 ? 's' : ''} in a row` : 'Ten minutes, both of you, once a week.', btn('startcheck', 'Start check-in', 'go')) + `<section class="card"><h2>Past check-ins</h2>${l.length ? `<ul class="list">${l.map(x => `<li><div class="t"><b>${nice(x.date)} ${x.date.slice(0, 4)}</b><small>${x.win ? `Win: ${esc(x.win)}<br>` : ''}${x.change ? `Next: ${esc(x.change)}` : ''}</small></div><div class="a num">${R(x.debt)}<small>debt</small></div></li>`).join('')}</ul>` : empty('Your first one sets the starting line.')}</section>`;
  },
  import() {
    return head('Bank statements', 'The page reads the PDF on your own device, sorts it and shows you before anything is saved.', btn('pickfile', 'Choose files', 'go')) + `<div class="two"><section class="card"><h2>What it does</h2><ul class="list"><li><div class="t"><b>Sorts your spending</b><small>Change a shop's category once and it remembers.</small></div></li><li><div class="t"><b>Ticks off bills it finds</b><small>With the real amount and date.</small></div></li><li><div class="t"><b>Updates your debts</b><small>From the closing balance.</small></div></li><li><div class="t"><b>Skips doubles</b><small>Anything already logged by hand or loaded before is left out.</small></div></li></ul></section><section class="card"><h2>Loaded so far</h2>${loaded()}<p class="soft small" style="margin-top:12px">Works with FNB and Discovery Bank PDFs, FNB interim statements (PDF or zip) and update files from Claude.</p></section></div>`;
  },
  settings() {
    return head('Settings', `Logged in as ${esc(ME.name)}`) + `<div class="two"><section class="card stack"><h2>Your login</h2><div class="row">${btn('pass', 'Change password')}${btn('logout', 'Log out', 'quiet')}</div></section><section class="card stack"><h2>The month</h2><p class="soft">Each month runs from payday to the day before the next one. Payday is the ${pay()}th.</p><div class="row">${btn('payday', 'Change payday')}${btn('target', 'Change business target')}</div></section><section class="card stack"><h2>The sky behind the page</h2><p class="soft">These are the real southern stars, where they are right now. Turn the movement off to save battery on this device.</p><div class="row">${btn('still', document.documentElement.dataset.still === '1' ? 'Turn movement on' : 'Turn movement off')}</div></section><section class="card stack"><h2>On your phone</h2><p class="soft">Put this page on your home screen so it opens like an app.</p><div class="row">${btn('install', 'Download to this phone', 'go')}</div></section><section class="card stack"><h2>Your data</h2><p class="soft">Keep your own copy whenever you like.</p><div class="row">${btn('export', 'Download a backup')}</div></section></div>`;
  },
  more() { return head('More') + `<div class="more-grid">${TABS.slice(3).map(([k, n, i]) => `<button data-go="${k}">${ic(i || k)}<b>${n}</b></button>`).join('')}</div>`; }
};
/* financing */
// instalments the bank shows after the last statement from the lender
const since = x => x.bill && x.date ? S.tx.filter(t => t.cat === 'bill:' + x.bill && t.date > x.date).sort(by(t => t.date)) : [];
const showPays = new Set();
function settle(x, v) { // spread the real new balance over the instalments paid since the last one
  const l = since(x).filter(t => t.date <= v.date); if (!l.length || v.b >= x.balance) return []; const f = x.fee || 0, cost = v.b - x.balance + sum(l, t => t.amount), it = (cost - f * l.length) / l.length; if (it < 0) return [];
  let b = x.balance; return l.map(t => { b = b + it + f - t.amount; return { d: t.date, paid: t.amount, int: Math.round(it * 100) / 100, fee: f, bal: Math.round(b * 100) / 100 }; });
}
function stmTable(d) { // a card's own statements, newest first
  const l = [...d.stm].sort(by(x => x.d, -1)), t = k => sum(l, x => x[k]), fee = x => (x.fee || 0) + (x.ins || 0), cost = t('int') + sum(l, fee), open = showPays.has(d.id), box = (n, v, c = '') => `<div><dt>${n}</dt><dd class="num ${c}">${v}</dd></div>`, z = v => v ? R(v, 2) : '<span class="soft">-</span>';
  return `<section class="card" style="margin-top:16px"><h2>${esc(d.name)}: statement history</h2><dl class="facts" style="margin:14px 0">${box(esc(d.out || 'Bought'), R(t('buy')))}${box('Paid in', R(t('paid')), 'ok')}${box('Interest', R(t('int')), 'bad')}${box('Fees and insurance', R(sum(l, fee)), 'bad')}</dl><p class="soft small">Over ${l.length} statements, using this card cost ${R(cost)} on top of what you ${d.out ? 'took out' : 'bought'}. The latest statement added ${R(l[0].int + fee(l[0]), 2)}.</p><div class="pays" style="border:0;margin:0;padding:0"><table><thead><tr><th>Statement</th><th class="r">${esc(d.out || 'Bought')}</th><th class="r">Paid</th><th class="r wide">Interest</th><th class="r wide">Fees</th><th class="r">Balance</th></tr></thead><tbody>${l.slice(0, open ? 999 : 14).map(x => `<tr><td>${nice(x.d)} ${x.d.slice(0, 4)}</td><td class="r num">${z(x.buy)}</td><td class="r num ok">${z(x.paid)}<small class="slim">${R(x.int + fee(x), 2)} costs</small></td><td class="r num wide">${z(x.int)}</td><td class="r num wide">${z(fee(x))}</td><td class="r num"><b>${R(x.bal, 2)}</b></td></tr>`).join('')}</tbody></table>${l.length > 14 ? `<p style="margin-top:12px">${btn('allpays', open ? 'Show fewer' : `Show all ${l.length}`, 's quiet', `data-id="${d.id}"`)}</p>` : ''}</div></section>`;
}
function payTable(x) {
  const st = [...(x.pays || [])].sort(by(p => p.d)), i = (x.rate || 0) / 1200; let b = x.balance;
  const late = since(x).map(t => { const n = b * i, f = x.fee || 0; b = Math.max(0, b + n + f - t.amount); return { d: t.date, paid: t.amount, int: n, fee: f, bal: b, est: true }; }), all = [...st, ...late].reverse();
  if (!all.length) return '';
  const tp = sum(st, p => p.paid), ti = sum(st, p => p.int), tf = sum(st, p => p.fee), off = tp - ti - tf, open = showPays.has(x.id), box = (n, v, c = '') => `<div><dt>${n}</dt><dd class="num ${c}">${v}</dd></div>`;
  return `<div class="pays"><h2>Payments and running balance</h2>${st.length ? `<dl class="facts" style="margin:14px 0">${box(`Paid in ${st.length} payments`, R(tp))}${box('Came off the loan', R(off), 'ok')}${box('Went to interest', R(ti), 'bad')}${box('Went to fees', R(tf))}</dl><div class="split" role="img" aria-label="Of every R100 paid, R${Math.round(off / tp * 100)} came off the loan"><i style="width:${off / tp * 100}%"></i><i style="width:${ti / tp * 100}%"></i><i style="width:${tf / tp * 100}%"></i></div><p class="soft small">Of every R100 you paid, R${Math.round(off / tp * 100)} came off the loan.</p>` : ''}<table><thead><tr><th>Date</th><th class="r">Paid</th><th class="r wide">Interest</th><th class="r wide">Fee</th><th class="r">Off the loan</th><th class="r">Balance</th></tr></thead><tbody>${all.slice(0, open ? 999 : 14).map(p => `<tr><td>${nice(p.d)} ${p.d.slice(0, 4)}${p.est ? '<small class="warn">Not on a statement yet</small>' : ''}</td><td class="r num">${R(p.paid, 2)}<small class="slim">${R(p.int + p.fee, 2)} costs</small></td><td class="r num wide">${p.est ? 'about ' : ''}${R(p.int, p.est ? 0 : 2)}</td><td class="r num wide">${R(p.fee, 2)}</td><td class="r num ok">${p.est ? 'about ' : ''}${R(p.paid - p.int - p.fee, p.est ? 0 : 2)}</td><td class="r num"><b>${p.est ? 'about ' : ''}${R(p.bal, p.est ? 0 : 2)}</b></td></tr>`).join('')}${(open || all.length <= 14) && x.amount ? `<tr><td>${x.start ? `${nice(x.start)} ${x.start.slice(0, 4)}` : 'Start'}</td><td colspan="4" class="soft wide">Amount borrowed</td><td colspan="2" class="soft slimc">Borrowed</td><td class="r num"><b>${R(x.amount, 2)}</b></td></tr>` : ''}</tbody></table>${all.length > 14 ? `<p style="margin-top:12px">${btn('allpays', open ? 'Show fewer' : `Show all ${all.length}`, 's quiet', `data-id="${x.id}"`)}</p>` : ''}</div>`;
}
function loan(x) {
  const i = (x.rate || 0) / 1200, pay1 = Math.max(0, (x.instalment || 0) - (x.fee || 0)); let owe = x.balance || 0, ahead = 0;
  // carry the last known balance forward to today, one instalment at a time
  if (x.date && pay1) { const a = day(x.date), n = new Date(); let m = (n.getFullYear() - a.getFullYear()) * 12 + n.getMonth() - a.getMonth(); if (n.getDate() < (x.day || 1)) m--; if (a.getDate() < (x.day || 1)) m++; ahead = Math.max(0, since(x).length - Math.max(0, m)); for (let k = 0; k < Math.min(Math.max(m, since(x).length), 600) && owe > 0; k++) owe = Math.max(0, owe * (1 + i) - pay1); }
  const run = extra => { let b = owe, n = 0, int = 0; while (b > .5 && n < 600) { const t = b * i; int += t; b = b + t - pay1 - extra; n++; } const e = new Date(); e.setMonth(e.getMonth() + n + ahead); return { n, int, by: `${MN[e.getMonth()]} ${e.getFullYear()}` }; };
  return { owe, run, moved: Math.abs(owe - (x.balance || 0)) > 1 };
}
const loanSay = (x, e) => { const c = loan(x), a = c.run(0), b = c.run(e); return a.n >= 600 ? 'The instalment does not cover the interest. Check the numbers.' : !e ? `Paid off around ${a.by}, with about ${R(a.int)} more in interest.` : `Paid off around ${b.by}. That is ${dur(a.n - b.n)} sooner and saves about ${R(a.int - b.int)}.`; };
function loanLine(x) {
  const h = [...(x.history || [])].sort(by(p => p.d)); if (h.length < 3) return '';
  const W = 520, H = 96, a = +day(h[0].d), z = +day(h[h.length - 1].d), hi = x.amount || h[0].b, lo = h[h.length - 1].b * .985, P = h.map(p => [4 + (day(p.d) - a) / (z - a) * (W - 12), 8 + (hi - p.b) / (hi - lo) * (H - 18)].map(n => n.toFixed(1)).join(' '));
  return `<div><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Balance fell from ${R(h[0].b)} to ${R(h[h.length - 1].b)}"><path d="M${P.join('L')}" fill="none" stroke="var(--ok)" stroke-width="3"/><circle cx="${P[P.length - 1].split(' ')[0]}" cy="${P[P.length - 1].split(' ')[1]}" r="6" fill="var(--hand)"/></svg><div class="cl small soft num"><span>${nice(h[0].d)} ${h[0].d.slice(0, 4)}: ${R(h[0].b)}</span><span>${nice(h[h.length - 1].d)}: ${R(h[h.length - 1].b)}</span></div></div>`;
}
function loanCard(x) {
  const c = loan(x), f = x.amount ? Math.min(1, Math.max(0, 1 - c.owe / x.amount)) : 0, eq = x.worth ? x.worth - c.owe : null, fact = (n, v) => v ? `<div><dt>${n}</dt><dd class="num">${v}</dd></div>` : '', ds = (S.docs || []).filter(d => d.kind === 'finance' && d.link === x.id).length;
  return `<section class="card"><div class="ch"><div><h2>${esc(x.name)}</h2><p class="soft small">${esc([x.kind, x.lender].filter(Boolean).join(', '))}</p></div>${btn('loan', 'Edit', 's quiet', `data-id="${x.id}"`)}</div><div class="two"><div class="stack"><div><p class="big num">${x.est || c.moved ? 'About ' : ''}${R(c.owe)}</p><p class="soft small">still owed${x.amount ? ` of ${R(x.amount)}` : ''}</p></div>${good(f)}<p class="small soft">${Math.round(f * 100)}% paid off${eq !== null ? `. Worth about ${R(x.worth)}, so you are ${eq < 0 ? `${R(-eq)} behind` : `${R(eq)} ahead`}` : ''}</p>${x.est ? '<p class="warn small">This balance is worked out, not read from a statement. Update it when you have the real one.</p>' : x.date ? `<p class="soft small">Last statement balance ${R(x.balance)}, ${nice(x.date)}</p>` : ''}<div class="row">${btn('loanbal', 'Update balance', 's', `data-id="${x.id}"`)}${ds ? `<button class="btn s quiet" data-go="documents">${ds} document${ds > 1 ? 's' : ''}</button>` : ''}</div>${loanLine(x)}</div><div class="stack"><dl class="facts">${fact('Instalment', x.instalment ? `${R(x.instalment, 2)}` : '')}${fact('Interest', x.rate ? `${x.rate}%` : '')}${fact('Debit day', x.day ? `${x.day}${['th', 'st', 'nd', 'rd'][x.day % 100 > 10 && x.day % 100 < 14 ? 0 : x.day % 10] || 'th'}` : '')}${fact('Started', x.start ? `${MN[day(x.start).getMonth()].slice(0, 3)} ${x.start.slice(0, 4)}` : '')}${fact('Term', x.term ? `${x.term} months` : '')}</dl><label class="f"><span>Pay extra each month: <b class="num" id="lx-${x.id}">${R(x.extra || 0)}</b></span><input type="range" min="0" max="5000" step="100" value="${x.extra || 0}" data-loan="${x.id}" style="accent-color:var(--hand);width:100%;height:36px"></label><p id="ls-${x.id}">${loanSay(x, x.extra || 0)}</p>${x.note ? `<p class="soft small">${esc(x.note)}</p>` : ''}</div></div>${payTable(x)}</section>`;
}
const LK = ['Car', 'Home loan', 'Motorbike', 'Personal loan', 'Appliance or device', 'Other'];
function loanForm(x) {
  const n = !x; x = x || { id: uid(), kind: 'Home loan' };
  form(n ? 'Add financing' : esc(x.name), [{ k: 'name', l: 'What is it for', v: x.name, r: 1 }, [{ k: 'kind', l: 'Type', t: 'select', o: LK.map(k => [k, k]), v: x.kind }, { k: 'lender', l: 'Bank or lender', v: x.lender || '' }], [{ k: 'amount', l: 'Amount borrowed', t: 'money', v: x.amount || '', r: 1 }, { k: 'balance', l: 'Owed on last statement', t: 'money', v: x.balance ?? '', r: 1 }], [{ k: 'instalment', l: 'Instalment each month', t: 'money', v: x.instalment || '', r: 1 }, { k: 'fee', l: 'Admin fee inside that', t: 'money', v: x.fee || '' }], [{ k: 'rate', l: 'Interest % a year', t: 'money', v: x.rate || '' }, { k: 'day', l: 'Debit day', t: 'money', v: x.day || '' }], [{ k: 'start', l: 'Start date', t: 'date', v: x.start || '' }, { k: 'term', l: 'Term in months', t: 'money', v: x.term || '' }], { k: 'worth', l: 'What it is worth today, if you know', t: 'money', v: x.worth || '' }, { k: 'note', l: 'Note', v: x.note || '' }, ...(n ? [{ k: 'bill', l: 'Also add the instalment to my monthly bills', t: 'check', v: true }] : [])], d => {
    const { bill, ...v } = d, it = { ...x, ...v, day: Math.min(31, Math.max(0, Math.round(v.day))) }; if (n || v.balance !== x.balance) { it.date = today(); it.est = false; }
    save([put('loans', it), ...(bill ? [put('bills', { id: 'loan-' + x.id.slice(0, 8), name: d.name, amount: d.instalment, day: it.day || 1, from: cycOf(today()), match: '', note: '' })] : [])], 'Saved');
  }, n ? null : () => save(del('loans', x.id), 'Deleted'));
}

/* documents */
const KINDS = [['id', 'ID and licences'], ['address', 'Proof of address'], ['bank', 'Bank statements'], ['work', 'Work contract'], ['pay', 'Payslips and invoices'], ['tax', 'Tax'], ['finance', 'Finance agreements and statements'], ['other', 'Other']];
const FICA = [['id', 'ID document', 1, 0], ['address', 'Proof of address, under three months old', 1, 92], ['bank', 'Bank statements, last three months', 3, 110], ['work', 'Work contract', 1, 0]];
const picks = new Set(), size = n => n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
const PIECE = 3e6, OKT = /\.(pdf|jpe?g|png|docx?|xlsx?|zip)$/i;
function guess(n) {
  const s = n.toLowerCase(), dm = /(20\d\d)[-_ ]?(\d\d)[-_ ]?(\d\d)/.exec(s), valid = dm && +dm[2] >= 1 && +dm[2] <= 12 && +dm[3] >= 1 && +dm[3] <= 31;
  const kind = /car finance|marquis|loan|instal|offer to purchase|finance/.test(s) ? 'finance' : /\bid\b|passport|licen[cs]e|identity/.test(s) ? 'id' : /address|residence|lease|municipal/.test(s) ? 'address' : /contract|employ/.test(s) ? 'work' : /payslip|invoice/.test(s) ? 'pay' : /ita34|tax|irp5|sars/.test(s) ? 'tax' : /statement|fnb|discovery|bank/.test(s) ? 'bank' : 'other';
  return { kind, who: /\bmel(anie)?\b/.test(s) ? 'Mel' : /\bjay\b|jacobus|j steenkamp/.test(s) ? 'Jay' : ME.name, date: valid ? `${dm[1]}-${dm[2]}-${dm[3]}` : '' };
}
function upForm(files) {
  const ok = files.filter(f => OKT.test(f.name) && f.size > 0 && f.size <= 25e6), bad = files.filter(f => !ok.includes(f)), rows = ok.map(f => ({ f, id: uid(), name: f.name.replace(/\.[^.]+$/, ''), ...guess(f.name) })), have = new Set((S.docs || []).map(d => d.name + d.size));
  sheet(`<form>${dh(`Add ${ok.length} document${ok.length === 1 ? '' : 's'}`)}${bad.map(f => `<p class="bad small">${esc(f.name)} was left out. Use PDFs, photos, Word, Excel or zip files up to 25 MB that are not empty.</p>`).join('')}<div class="tw"><table><thead><tr><th>Name</th><th>Type</th><th>Whose</th><th>Date on it</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td style="min-width:200px"><input class="in" name="n${i}" value="${esc(r.name)}" aria-label="Name"></td><td><select class="in" style="min-width:170px" name="k${i}" aria-label="Type">${KINDS.map(([k, n]) => `<option value="${k}" ${k === r.kind ? 'selected' : ''}>${n}</option>`).join('')}</select></td><td><select class="in" style="min-width:90px" name="w${i}" aria-label="Whose">${['Jay', 'Mel', 'Both'].map(w => `<option ${w === r.who ? 'selected' : ''}>${w}</option>`).join('')}</select></td><td><input class="in" type="date" name="d${i}" value="${r.date}" aria-label="Date"></td></tr>`).join('')}</tbody></table></div><p class="err" hidden></p><div class="df"><button class="btn go" ${ok.length ? '' : 'disabled'}>Save to the vault</button></div></form>`, true);
  $('form', dlg).onsubmit = async e => {
    e.preventDefault(); const fm = e.target, b = $('.df .go', fm), er = $('.err', fm); b.disabled = true; er.hidden = true;
    for (const [i, r] of rows.entries()) {
      if (r.done) continue; const nm = fm.elements['n' + i].value.trim() || r.name; if (have.has(nm + r.f.size)) { r.done = 1; continue; }
      b.textContent = `Saving ${i + 1} of ${rows.length}`;
      try {
        const parts = Math.max(1, Math.ceil(r.f.size / PIECE)); r.id = uid();
        for (let n = 0; n < parts; n++) { const x = await fetch(`/api/money?a=doc&id=${r.id}&n=${n}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Money': '1' }, body: await r.f.slice(n * PIECE, (n + 1) * PIECE).arrayBuffer() }); if (!x.ok) throw new Error((await x.json().catch(() => ({}))).error || 'The upload stopped.'); }
        const kind = fm.elements['k' + i].value; save(put('docs', { id: r.id, name: nm, ext: r.f.name.split('.').pop().toLowerCase(), size: r.f.size, parts, kind, who: fm.elements['w' + i].value, date: fm.elements['d' + i].value, at: today(), by: ME.name, ...(kind === 'finance' && (S.loans || []).length === 1 ? { link: S.loans[0].id } : {}) })); r.done = 1;
      } catch (x) { er.hidden = false; er.textContent = `${nm}: ${x.message} The ones before it are saved.`; b.disabled = false; b.textContent = 'Try again'; return; }
    }
    close(); toast(`${rows.length} saved`);
  };
}
const unlock = () => new Promise(done => { let ok = false; form('Open the vault', [{ k: 'password', l: `${ME.name}'s password`, t: 'pass', ac: 'current-password', r: 1, h: 'Stays open for ten minutes.' }], async v => { await api('vault', v); ok = true; }, null, 'Open'); dlg.addEventListener('close', () => done(ok), { once: true }); });
async function pull(d, again) {
  const out = [];
  for (let n = 0; n < d.parts; n++) { const r = await fetch(`/api/money?a=doc&id=${d.id}&n=${n}`, { cache: 'no-store' }); if (r.status === 403 && !again) { if (!await unlock()) return null; return pull(d, 1); } if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not download'); out.push(new Uint8Array(await r.arrayBuffer())); }
  const a = new Uint8Array(sum(out, x => x.length)); let o = 0; for (const x of out) { a.set(x, o); o += x.length; } return a;
}
const MIME = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', zip: 'application/zip' };
const give = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
const fname = d => `${d.name.replace(/[\\/:*?"<>|]+/g, ' ').trim()}.${d.ext}`;
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) { // plain zip, no compression: these files are compressed already
  const enc = new TextEncoder(), body = [], dir = []; let off = 0; const H = (n, f) => { const b = new Uint8Array(n), v = new DataView(b.buffer); f(v); return b; };
  for (const { name, data } of files) {
    const nm = enc.encode(name); let c = ~0; for (const x of data) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const co = (v, o) => { v.setUint16(o, 20, 1); v.setUint16(o + 2, 0x800, 1); v.setUint32(o + 6, 0x5C210000, 1); v.setUint32(o + 10, c, 1); v.setUint32(o + 14, data.length, 1); v.setUint32(o + 18, data.length, 1); v.setUint16(o + 22, nm.length, 1); };
    const at = off, h = H(30, v => { v.setUint32(0, 0x04034b50, 1); co(v, 4); }); body.push(h, nm, data); off += 30 + nm.length + data.length;
    dir.push(H(46, v => { v.setUint32(0, 0x02014b50, 1); v.setUint16(4, 20, 1); co(v, 6); v.setUint32(42, at, 1); }), nm);
  }
  const ds = sum(dir, x => x.length); return new Blob([...body, ...dir, H(22, v => { v.setUint32(0, 0x06054b50, 1); v.setUint16(8, files.length, 1); v.setUint16(10, files.length, 1); v.setUint32(12, ds, 1); v.setUint32(16, off, 1); })], { type: 'application/zip' });
}
async function getMany(l, name) {
  if (!l.length) return toast('Nothing to download yet.');
  try { const out = [], used = {}; for (const [i, d] of l.entries()) { const a = await pull(d); if (!a) return; toast(`Fetching ${i + 1} of ${l.length}`); let n = fname(d); if (used[n]) n = n.replace(/(\.[^.]+)$/, ` ${++used[n]}$1`); else used[n] = 1; out.push({ name: n, data: a }); } give(zip(out), name); toast('Pack downloaded'); } catch (e) { toast(e.message); }
}
const txRow = t => `<li><button class="t" data-act="tx" data-id="${esc(t.id)}"><b>${esc(t.note || catName(t.cat))}</b><small>${nice(t.date)}, ${esc(catName(t.cat))}${t.who ? `, ${esc(t.who)}` : ''}${t.slip ? ', slip saved' : ''}</small></button><div class="a num">${money(t.amount)}</div></li>`;
const ACC = { fusion: ['Jay', 'overdraft'], mel: ['Mel', null], discovery: ['Jay', 'discovery'], fnbcard: ['Jay', 'fnbcard'], business: ['Jay', null], fnb: ['', null] };
const ACN = new Proxy({ fusion: 'Current account 1', mel: 'Current account 2', discovery: 'Card 1', fnbcard: 'Card 2', business: 'Business account', fnb: 'Bank account' }, { get: (d, k) => S?.settings.accounts?.[k] || d[k] });
const loaded = () => { const k = Object.keys(ACN).map(a => [a, S.tx.filter(t => t.acc === a)]).filter(x => x[1].length); return k.length ? `<ul class="list">${k.map(([a, l]) => `<li><div class="t"><b>${ACN[a]}</b><small>${l.length} transactions, up to ${nice(l.map(t => t.date).sort().pop())}</small></div></li>`).join('')}</ul>` : empty('No statements yet.'); };
const lastCheck = () => [...S.checkins].sort(by(x => x.date, -1))[0];
function streak() { const l = [...S.checkins].map(x => x.date).sort().reverse(); if (!l.length || gap(l[0], today()) > 10) return 0; let n = 1; for (let i = 1; i < l.length; i++) { const g = gap(l[i], l[i - 1]); if (g < 3) continue; if (g > 10) break; n++; } return n; }
const goalSaved = g => { if (!g.room) return g.saved || 0; const d = S.debts.find(x => x.id === g.room); return d ? Math.max(0, d.limit - d.balance) : 0; };
function fuelStats() {
  const o = {};
  for (const v of S.vehicles) {
    const l = S.fuel.filter(x => x.vehicle === v.id && x.odo).sort(by(x => x.odo)), full = l.filter(x => x.full);
    if (full.length < 2) continue;
    const a = full[0], z = full[full.length - 1], km = z.odo - a.odo, mid = l.filter(x => x.odo > a.odo && x.odo <= z.odo), L = sum(mid, x => x.litres);
    if (km > 0 && L > 0) o[v.id] = { kmpl: km / L, cpk: sum(mid, x => x.total) / km, odo: l[l.length - 1].odo };
  }
  return o;
}
function payoff(extra) {
  let l = S.debts.filter(d => d.balance > 0).map(d => ({ b: d.balance, r: (d.rate || 0) / 1200, p: d.min || 0, f: d.fee || 0 })), n = 0;
  const start = sum(l, d => d.p) + extra; let interest = 0;
  while (l.some(d => d.b > .5) && n < 600) {
    n++; let pot = start;
    for (const d of l) { if (d.b <= .5) continue; const i = d.b * d.r + d.f; interest += i; d.b += i; }
    for (const d of l) { const x = Math.min(d.b, d.p, pot); d.b -= x; pot -= x; }
    for (const d of [...l].filter(d => d.b > 0).sort((a, b) => b.r - a.r || a.b - b.b)) { const x = Math.min(d.b, pot); d.b -= x; pot -= x; }
  }
  const e = new Date(); e.setMonth(e.getMonth() + n);
  return { months: n, interest, label: `${MN[e.getMonth()]} ${e.getFullYear()}` };
}
const dur = m => { const y = Math.floor(m / 12), r = m % 12; return [y && `${y} year${y > 1 ? 's' : ''}`, r && `${r} month${r > 1 ? 's' : ''}`].filter(Boolean).join(' and ') || 'no time'; };
const extraSay = (p, p0, x) => !S.debts.length ? '' : p.months >= 600 ? 'Current payments do not cover the interest. Slide to see what would.' : !x ? `Clear in about ${dur(p.months)}, with about ${R(p.interest)} in interest.` : p0.months >= 600 ? `Clear in about ${dur(p.months)}. Without the extra it would never be paid off.` : `Clear in about ${dur(p.months)}. That is ${dur(p0.months - p.months)} sooner and saves about ${R(p0.interest - p.interest)} in interest.`;
function meter(f) { const p = (r, a) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`, A = Math.PI, g = Math.min(1, Math.max(0, f)), e = A + A * g, c = g > .9 ? 'bad' : g > .7 ? 'warn' : 'ok'; return `<svg viewBox="0 0 200 112" style="width:100%;max-width:230px;margin:auto" role="img" aria-label="${Math.round(f * 100)}% of the limit used"><path d="M${p(84, A)}A84 84 0 0 1 ${p(84, 2 * A)}" fill="none" stroke="var(--bg)" stroke-width="14"/><path d="M${p(84, A)}A84 84 0 0 1 ${p(84, e)}" fill="none" stroke="var(--${c})" stroke-width="14"/><path d="M100 100L${p(66, e)}" stroke="var(--hand)" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="100" r="7" fill="var(--hand)"/><text x="100" y="78" text-anchor="middle" fill="var(--lume)" font-size="0"> </text></svg><p class="small soft" style="text-align:center;margin-top:-8px">${Math.round(f * 100)}% used</p>`; }
function debtChart(small) {
  const ds = [...new Set(S.debts.flatMap(d => (d.history || []).map(h => h.d)))].sort();
  // A debt with no earlier reading is held at its first known balance, so adding one never looks like new borrowing.
  const at = (d, x) => { const h = [...(d.history || [])].sort(by(h => h.d)); if (!h.length) return d.balance || 0; const p = h.filter(h => h.d <= x); return (p.length ? p[p.length - 1] : h[0]).b; };
  const pts = ds.map(x => [x, sum(S.debts, d => at(d, x))]);
  if (pts.length < 2) return '<p class="soft small">The trend line appears after your second balance update.</p>';
  const W = 520, H = small ? 90 : 180, x0 = +day(pts[0][0]), x1 = +day(pts[pts.length - 1][0]), hi = Math.max(...pts.map(p => p[1])), lo = Math.min(...pts.map(p => p[1])), pd = Math.max((hi - lo) * .25, hi * .02), X = d => 4 + (day(d) - x0) / (x1 - x0) * (W - 8), Y = v => 14 + (hi + pd - v) / (hi - lo + 2 * pd) * (H - 28);
  const L = pts.map(p => `${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`), e = pts[pts.length - 1], dn = e[1] <= pts[0][1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debt went from ${R(pts[0][1])} on ${nice(pts[0][0])} to ${R(e[1])} on ${nice(e[0])}"><path d="M${L.join('L')}" fill="none" stroke="var(--lume)" stroke-width="3" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${L[i].split(' ')[0]}" cy="${L[i].split(' ')[1]}" r="${i === pts.length - 1 ? 7 : 3.5}" fill="var(--${i === pts.length - 1 ? 'hand' : 'lume'})"/>`).join('')}</svg><div class="cl small soft num"><span>${nice(pts[0][0])}: ${R(pts[0][1])}</span><span>${nice(e[0])}: ${R(e[1])}, ${dn ? 'down' : 'up'} ${R(Math.abs(e[1] - pts[0][1]))}</span></div>`;
}

/* ================= dialogs ================= */
const dlg = $('#dlg');
const close = () => dlg.close();
dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
function sheet(html, wide) { dlg.className = wide ? 'wide' : ''; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const dh = t => `<div class="dh"><h2>${t}</h2><button type="button" class="ib" data-act="close" aria-label="Close">${ic('x')}</button></div>`;
const field = f => {
  if (f.t === 'check') return `<label class="chk"><input type="checkbox" name="${f.k}" ${f.v ? 'checked' : ''}><span>${f.l}</span></label>`;
  const c = f.t === 'select' ? `<select class="in" name="${f.k}">${f.o.map(([v, n]) => `<option value="${esc(v)}" ${v === (f.v ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : f.t === 'area' ? `<textarea class="in" name="${f.k}">${esc(f.v)}</textarea>` : `<input class="in ${f.t === 'money' ? 'num' : ''}" name="${f.k}" value="${esc(f.v ?? '')}" type="${f.t === 'date' ? 'date' : f.t === 'month' ? 'month' : f.t === 'pass' ? 'password' : 'text'}" ${f.t === 'money' ? 'inputmode="decimal"' : ''} ${f.t === 'pass' ? `autocomplete="${f.ac}" minlength="${f.min || 1}"` : 'autocomplete="off"'} ${f.r ? 'required' : ''}>`;
  return `<label class="f"><span>${f.l}</span>${c}${f.h ? `<small>${f.h}</small>` : ''}</label>`;
};
function form(title, fields, onSave, onDel, label = 'Save') {
  sheet(`<form>${dh(title)}${fields.map(f => Array.isArray(f) ? `<div class="cols">${f.map(field).join('')}</div>` : field(f)).join('')}<p class="err" hidden></p><div class="df">${onDel ? '<button type="button" class="btn del" data-x>Delete</button>' : ''}<button class="btn go">${label}</button></div></form>`);
  const fm = $('form', dlg), flat = fields.flat();
  fm.onsubmit = async e => {
    e.preventDefault(); const d = {};
    for (const f of flat) { const el = fm.elements[f.k]; d[f.k] = f.t === 'check' ? el.checked : f.t === 'money' ? val(el.value) : el.value.trim(); }
    try { if (await onSave(d) !== false) close(); } catch (x) { const p = $('.err', fm); p.hidden = false; p.textContent = x.message; }
  };
  const x = $('[data-x]', dlg);
  if (x) x.onclick = () => { if (x.dataset.sure) { onDel(); close(); } else { x.dataset.sure = 1; x.textContent = 'Tap again to delete'; } };
}
const WHO = [['Jay', 'Jay'], ['Mel', 'Mel']];
const find = (c, id) => (S[c] || []).find(x => x.id === id);

async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1500 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .72);
}
/* a slip photo is stored the moment it is taken, then the amount can be filled in now or later */
const pickers = [true, false].map(cam => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (cam) i.setAttribute('capture', 'environment'); else i.multiple = true; i.style.display = 'none'; i.onchange = () => { const l = [...i.files]; i.value = ''; if (l.length) keepSlips(l); }; document.body.append(i); return i; });
async function keepSlips(files) {
  const all = files.length; let last = null;
  while (files.length) {
    toast(all > 1 ? `Saving ${all - files.length + 1} of ${all}` : 'Saving the photo');
    try { const { id } = await api('slip', { data: await shrink(files[0]) }); last = { id, date: today(), at: new Date().toISOString(), who: ME.name }; save(put('slips', last)); files.shift(); }
    catch (x) {
      if (x.status === 401) return gate(true);
      sheet(`<form>${dh('Not saved yet')}<p>${files.length > 1 ? `${files.length} photos have` : 'The photo has'} not been saved. ${x.status || !navigator.onLine || x instanceof TypeError ? 'Check your signal and try again.' : 'This phone could not read the photo. Take it again.'}</p><div class="df"><button type="button" class="btn quiet" data-k>Keep on this phone</button><button class="btn go">Try again</button></div></form>`);
      $('form', dlg).onsubmit = e => { e.preventDefault(); close(); keepSlips(files); }; $('[data-k]', dlg).onclick = () => { files.forEach((f, i) => give(f, f.name || `slip-${today()}-${i + 1}.jpg`, f.type)); close(); }; return;
    }
  }
  if (all === 1) return txForm(null, last);
  toast(`${all} slips saved`); location.hash = 'slips';
}
// a payment the bank statement already brought in, so the slip joins it instead of counting twice
const twin = (a, d) => S.tx.filter(x => !x.slip && x.amount === a && Math.abs(gap(x.date, d)) <= 4).sort(by(x => Math.abs(gap(x.date, d))))[0];
function txForm(t, photo) {
  const n = !t; t = t || { id: uid(), date: photo?.date || today(), cat: S.settings['last' + ME.id] || S.budgets[0]?.id, who: ME.name, src: 'hand' };
  const cats = [...S.budgets.map(b => [b.id, b.name]), ...(n ? [['income', 'Money in']].filter(x => !photo || x[0] !== 'income') : [['transfer', 'Own accounts'], ['fees', 'Bank fees'], ...S.bills.map(b => ['bill:' + b.id, b.name + ' (bill)'])])];
  if (!n && !cats.some(c => c[0] === t.cat)) cats.push([t.cat, catName(t.cat)]);
  const c = cycOf(today());
  const shot = (nm, l, cam) => `<label class="btn">${cam ? ic('cam') : ''}<span>${l}</span><input type="file" accept="image/*" ${cam ? 'capture="environment"' : ''} name="${nm}" class="fi"></label>`;
  const shots = `<div class="cols">${shot('slip', t.slip ? 'New slip photo' : 'Take slip photo', 1)}${shot('slip2', 'Choose a photo')}</div><img class="slip" id="pre" alt="Slip photo" hidden>`;
  sheet(`<form>${dh(photo ? 'What was it?' : n ? 'Add spending' : 'Edit')}${photo ? `<img class="slip short" alt="Slip photo" src="/api/money?a=slip&id=${esc(photo.id)}">` : ''}<label class="f"><span>${photo ? 'Total on the slip, in rand' : 'Amount in rand'}</span><input class="in amt num" name="amount" inputmode="decimal" autocomplete="off" required value="${t.amount ?? ''}" ${n ? 'autofocus' : ''}></label>${n ? `<fieldset style="border:0;margin:0;padding:0"><legend class="small soft" style="margin-bottom:6px">Category</legend><div class="chips">${cats.map(([k, l]) => `<label><input type="radio" name="cat" value="${esc(k)}" ${k === t.cat ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset><p id="imp" class="small"></p><p id="tw" class="note" hidden></p>` : field({ k: 'cat', l: 'Category', t: 'select', o: cats, v: t.cat })}${field({ k: 'note', l: 'Where or what', v: t.note })}<div class="cols">${field({ k: 'date', l: 'Date', t: 'date', v: t.date, r: 1 })}${field({ k: 'who', l: 'Who', t: 'select', o: [...WHO, ['', 'Not sure']], v: t.who })}</div>${!n && t.src !== 'hand' ? field({ k: 'learn', l: `Always sort "${esc(merchant(t.note || ''))}" this way`, t: 'check', v: false }) : ''}${t.slip ? `<img class="slip" alt="Slip" src="/api/money?a=slip&id=${esc(t.slip)}">` : ''}${photo ? '' : shots}<p class="err" hidden></p><div class="df">${photo ? '<button type="button" class="btn del" data-bin>Delete photo</button><button type="button" class="btn quiet" data-act="close">Later</button>' : n ? '' : '<button type="button" class="btn del" data-x>Delete</button>'}<button class="btn go">${n ? 'Save' : 'Save changes'}</button></div></form>`);
  const f = $('form', dlg);
  const hint = () => { const p = $('#imp'); if (!p) return; const b = month(c).buds.find(x => x.g.id === f.elements.cat.value), a = val(f.elements.amount.value); if (!b || !a) return p.textContent = ''; const l = b.limit - b.spent - a; p.className = 'small ' + (l < 0 ? 'bad' : 'soft'); p.textContent = l < 0 ? `This puts ${b.g.name} ${R(-l)} over for the month.` : `${R(l)} will be left for ${b.g.name}.`; };
  let file = null, tw = null;
  const same = () => { const p = $('#tw'); if (!p) return; tw = photo || file ? twin(val(f.elements.amount.value), f.elements.date.value || today()) : null; p.hidden = !tw; if (tw) p.innerHTML = `<label class="chk"><input type="checkbox" id="join" checked> <span>Already in your list: ${esc(tw.note || catName(tw.cat))}, ${nice(tw.date)}. Add the slip to that one.</span></label>`; };
  f.oninput = e => { hint(); if (e.target.id !== 'join') same(); if (tw && $('#join')?.checked) $('#imp').textContent = ''; };
  for (const i of $$('.fi', f)) i.onchange = () => { if (!i.files[0]) return; file = i.files[0]; const p = $('#pre'); p.src = URL.createObjectURL(file); p.hidden = false; same(); };
  const bin = $('[data-bin]', dlg); if (bin) bin.onclick = () => { if (!bin.dataset.sure) { bin.dataset.sure = 1; bin.textContent = 'Tap again'; return; } save(del('slips', photo.id), 'Photo deleted'); fetch(`/api/money?a=slip&id=${photo.id}`, { method: 'DELETE', headers: { 'X-Money': '1' } }).catch(() => {}); close(); };
  f.onsubmit = async e => {
    e.preventDefault(); const er = $('.err', f), a = val(f.elements.amount.value), b = $('.df .go', f);
    if (!a) { er.hidden = false; er.textContent = 'Enter an amount.'; return; }
    const it = { ...t, amount: a, cat: f.elements.cat.value, note: f.elements.note.value.trim(), date: f.elements.date.value, who: f.elements.who.value };
    if (photo) it.slip = photo.id;
    if (file) { b.disabled = true; b.textContent = 'Saving photo'; try { it.slip = (await api('slip', { data: await shrink(file) })).id; } catch (x) { er.hidden = false; er.textContent = 'The photo could not be saved. Remove it or try again.'; b.disabled = false; b.textContent = 'Save'; return; } }
    if (n && it.cat === 'income') { save(put('extras', { id: it.id, date: it.date, amount: a, note: it.note || 'Extra money', who: it.who }), 'Money in added'); return close(); }
    const done = photo ? [del('slips', photo.id)] : [];
    if (n && it.slip && tw && $('#join')?.checked) { save([put('tx', { id: tw.id, slip: it.slip }), ...done], 'Slip added to that payment'); return close(); }
    const ops = [put('tx', it), ...done];
    if (n) ops.push({ op: 'settings', item: { ['last' + ME.id]: it.cat } });
    if (f.elements.learn?.checked) { const k = merchant(t.note || ''); if (k) { ops.push(put('rules', { id: k.replace(/ /g, '-'), cat: it.cat })); for (const x of S.tx) if (x.id !== t.id && x.src !== 'hand' && merchant(x.note || '') === k) ops.push(put('tx', { id: x.id, cat: it.cat })); } }
    save(ops, n ? `${money(a)} added` : 'Saved'); close();
  };
  const x = $('[data-x]', dlg); if (x) x.onclick = () => { if (x.dataset.sure) { save(del('tx', t.id), 'Deleted'); close(); } else { x.dataset.sure = 1; x.textContent = 'Tap again to delete'; } };
}
function planForm(c, b, word) { // bills and income share a form
  const n = !b, one = b?.months?.[cyc]; b = b || { id: uid(), day: 1 };
  const [y, m] = cyc.split('-'), label = `${MN[+m - 1]} ${y}`;
  form(n ? `Add ${word}` : esc(b.name), [{ k: 'name', l: 'Name', v: b.name, r: 1 }, [{ k: 'amount', l: 'Usual amount', t: 'money', v: b.amount, r: 1 }, { k: 'day', l: 'Day of the month', t: 'money', v: b.day, r: 1 }], ...(n ? [{ k: 'once', l: `Only for ${label}`, t: 'check', v: false }] : b.once ? [] : [{ k: 'one', l: `Different amount for ${label} only`, t: 'money', v: one ?? '', h: 'Leave empty to use the usual amount.' }]), ...(b.once ? [] : [[{ k: 'from', l: 'First month', t: 'month', v: b.from || '' }, { k: 'to', l: 'Last month', t: 'month', v: b.to || '' }]]), ...(c === 'bills' ? [{ k: 'match', l: 'Words on the bank statement', v: b.match || '', h: 'Lets the page tick this off for you. Separate with commas.' }, { k: 'note', l: 'Note', v: b.note || '' }] : [])], d => {
    const f = $('form', dlg), raw = f.elements.one?.value.trim(), it = { ...b, name: d.name, amount: d.amount, day: Math.min(31, Math.max(1, Math.round(d.day) || 1)) };
    if ('from' in d) { it.from = d.from; it.to = d.to; } if (c === 'bills') { it.match = d.match; it.note = d.note; } if (d.once) it.once = cyc;
    if (raw !== undefined) it.months = { ...(b.months || {}), [cyc]: raw === '' ? null : val(raw) };
    save(put(c, it), 'Saved');
  }, n ? null : () => save([del(c, b.id), ...S.marks.filter(k => k.id.endsWith(':' + b.id)).map(k => del('marks', k.id))], 'Deleted'));
}
function balOps(d, b, date = today()) { const h = (d.history || []).filter(x => x.d !== date); h.push({ d: date, b }); h.sort(by(x => x.d)); return put('debts', { id: d.id, balance: b, date, history: h.slice(-120) }); }
function debtForm(d) {
  const n = !d; d = d || { id: uid() };
  form(n ? 'Add a debt' : esc(d.name), [{ k: 'name', l: 'Name', v: d.name, r: 1 }, [{ k: 'balance', l: 'Owed now', t: 'money', v: d.balance, r: 1 }, { k: 'limit', l: 'Limit, if it has one', t: 'money', v: d.limit || '' }], [{ k: 'rate', l: 'Interest % a year', t: 'money', v: d.rate || '' }, { k: 'min', l: 'Paid each month', t: 'money', v: d.min || '' }], { k: 'note', l: 'Note', v: d.note || '' }], x => { const it = { ...d, name: x.name, limit: x.limit, rate: x.rate, min: x.min, note: x.note }; save(n || x.balance !== d.balance ? [put('debts', it), { ...balOps(d, x.balance) }] : put('debts', it), 'Saved'); }, n ? null : () => save(del('debts', d.id), 'Deleted'));
}
function fuelForm(x) {
  const n = !x; if (!S.vehicles.length) return ACT.newcar(); const last = [...S.fuel].sort(by(a => a.date)).pop();
  x = x || { id: uid(), date: today(), vehicle: last?.vehicle || S.vehicles[0].id, full: true, who: ME.name };
  form(n ? 'Log a fill-up' : 'Edit fill-up', [[{ k: 'vehicle', l: 'Vehicle', t: 'select', o: S.vehicles.map(v => [v.id, v.name]), v: x.vehicle }, { k: 'date', l: 'Date', t: 'date', v: x.date, r: 1 }], [{ k: 'total', l: 'Total paid', t: 'money', v: x.total, r: 1 }, { k: 'litres', l: 'Litres', t: 'money', v: x.litres, r: 1 }], [{ k: 'odo', l: 'Odometer (km)', t: 'money', v: x.odo || '' }, { k: 'station', l: 'Station', v: x.station || '' }], { k: 'full', l: 'Filled to the top', t: 'check', v: x.full }], d => {
    if (!d.litres || !d.total) throw new Error('Enter the total and the litres.');
    const prev = S.fuel.filter(f => f.vehicle === d.vehicle && f.id !== x.id && f.odo && f.date < d.date).sort(by(f => f.odo)).pop();
    if (d.odo && prev && d.odo < prev.odo) throw new Error(`The last reading was ${prev.odo.toLocaleString('en-US')} km. Check the odometer.`);
    save([put('fuel', { ...x, ...d, odo: Math.round(d.odo) }), put('tx', { id: 'fuel-' + x.id, date: d.date, amount: d.total, cat: 'fuel', note: d.station || 'Fuel', who: x.who, src: 'hand' })], 'Fill-up saved');
  }, n ? null : () => save([del('fuel', x.id), del('tx', 'fuel-' + x.id)], 'Deleted'));
}
function goalForm(g) { const n = !g; g = g || { id: uid(), saved: 0 }; form(n ? 'Add a goal' : esc(g.name), [{ k: 'name', l: 'Goal', v: g.name, r: 1 }, [{ k: 'target', l: 'Target', t: 'money', v: g.target, r: 1 }, ...(g.room ? [] : [{ k: 'saved', l: 'Saved so far', t: 'money', v: g.saved }])], { k: 'by', l: 'By when', t: 'date', v: g.by || '' }, { k: 'note', l: 'Why it matters', v: g.note || '' }], d => save(put('goals', { ...g, ...d }), 'Saved'), n ? null : () => save(del('goals', g.id), 'Deleted')); }
const CST = [['Talking', 'Talking'], ['Proposal sent', 'Proposal sent'], ['Active', 'Active'], ['Finished', 'Finished']];
function clientForm(c) { const n = !c; c = c || { id: uid(), status: 'Talking' }; form(n ? 'Add a client' : esc(c.name), [{ k: 'name', l: 'Client', v: c.name, r: 1 }, { k: 'status', l: 'Where it stands', t: 'select', o: CST, v: c.status }, [{ k: 'setup', l: 'Setup fee', t: 'money', v: c.setup || '' }, { k: 'monthly', l: 'Monthly fee', t: 'money', v: c.monthly || '' }], { k: 'note', l: 'Note', v: c.note || '' }], d => save(put('clients', { ...c, ...d }), 'Saved'), n ? null : () => save(del('clients', c.id), 'Deleted')); }
function invForm(i) { const n = !i; i = i || { id: uid(), due: addD(today(), 7) }; form(n ? 'Add money owed to you' : 'Edit', [{ k: 'client', l: 'Client', t: 'select', o: [['', 'No client'], ...S.clients.map(c => [c.id, c.name])], v: i.client }, { k: 'desc', l: 'What for', v: i.desc, r: 1 }, [{ k: 'amount', l: 'Amount', t: 'money', v: i.amount, r: 1 }, { k: 'due', l: 'Due', t: 'date', v: i.due, r: 1 }]], d => save([put('invoices', { ...i, ...d }), ...(i.paid ? [put('extras', { id: 'inv-' + i.id, amount: d.amount, note: d.desc })] : [])], 'Saved'), n ? null : () => save([del('invoices', i.id), del('extras', 'inv-' + i.id)], 'Deleted')); }
function budForm(g) {
  const n = !g; g = g || { id: 'c' + uid().slice(0, 8) }; const [y, m] = cyc.split('-');
  form(n ? 'Add a category' : esc(g.name), [{ k: 'name', l: 'Name', v: g.name, r: 1 }, { k: 'amount', l: 'Limit each month', t: 'money', v: g.amount, r: 1 }, ...(n ? [] : [{ k: 'one', l: `Different limit for ${MN[+m - 1]} ${y} only`, t: 'money', v: g.months?.[cyc] ?? '', h: 'Leave empty to use the usual limit.' }])], d => { const raw = $('form', dlg).elements.one?.value.trim(); save(put('budgets', { ...g, name: d.name, amount: d.amount, ...(raw !== undefined ? { months: { ...(g.months || {}), [cyc]: raw === '' ? null : val(raw) } } : {}) }), 'Saved'); }, n || ['groceries', 'fuel', 'other'].includes(g.id) ? null : () => save([del('budgets', g.id), ...S.tx.filter(t => t.cat === g.id).map(t => put('tx', { id: t.id, cat: 'other' }))], 'Deleted'));
}
/* weekly check-in */
function checkin() {
  const c = cycOf(today()), o = month(c), rev = S.debts.filter(d => d.limit), wk = o.bills.filter(x => !x.m && x.due <= addD(today(), 7)), hot = o.buds.filter(x => x.limit && x.spent / x.limit > o.dayNo / o.days + .04), lc = lastCheck(); let i = 0; const ans = {}, bals = {};
  const steps = [
    () => ['What do you owe right now?', `<p class="soft">Open your banking apps and type today's balances.</p>${rev.map(d => field({ k: 'b_' + d.id, l: esc(d.name), t: 'money', v: bals[d.id] ?? d.balance })).join('')}`],
    () => ['What must be paid this week?', wk.length ? `<ul class="list">${wk.map(x => { const k = mark(x.b.id, c); return billRow({ ...x, m: k }, c); }).join('')}</ul>` : '<p class="ok">Nothing is due in the next seven days.</p>'],
    () => ['How is the budget going?', hot.length ? `<p>These are running ahead of the month:</p>${hot.map(x => budRow(x, o).replace('data-act="bud"', 'disabled')).join('')}` : `<p class="ok">Every category is on pace, with ${R(o.left)} left for the month.</p>`],
    () => ['One win, one change', `${lc?.change ? `<p class="soft">Last time you said: ${esc(lc.change)}</p>` : ''}${field({ k: 'win', l: 'What went well this week?', v: ans.win })}${field({ k: 'change', l: 'What is the one thing you will do differently?', v: ans.change })}`]
  ];
  const take = () => { const f = $('form', dlg); for (const d of rev) if (f.elements['b_' + d.id]) bals[d.id] = val(f.elements['b_' + d.id].value); for (const k of ['win', 'change']) if (f.elements[k]) ans[k] = f.elements[k].value.trim(); };
  const show = () => {
    const [t, h] = steps[i]();
    sheet(`<form>${dh(t)}<p class="small soft">Step ${i + 1} of ${steps.length}</p>${h}<div class="df">${i ? '<button type="button" class="btn quiet" data-b>Back</button>' : ''}<button class="btn go">${i === steps.length - 1 ? 'Finish' : 'Next'}</button></div></form>`);
    $('form', dlg).onsubmit = e => { e.preventDefault(); take(); if (i < steps.length - 1) { i++; return show(); } const ops = rev.map(d => balOps(d, bals[d.id] ?? d.balance)), tot = totalDebt() + sum(rev, d => (bals[d.id] ?? d.balance) - d.balance), diff = lc ? tot - lc.debt : 0; save([...ops, put('checkins', { id: uid(), date: today(), debt: Math.round(tot), left: Math.round(o.left), by: ME.name, ...ans })]); close(); toast(!lc ? 'First check-in done' : diff < 0 ? `Done. Debt is down ${R(-diff)}` : diff > 0 ? `Done. Debt is up ${R(diff)}` : 'Check-in done'); };
    const b = $('[data-b]', dlg); if (b) b.onclick = () => { take(); i--; show(); };
  };
  checkin.redraw = show; show();
}

/* ================= statements ================= */
let pdfjs;
async function readFiles(files) {
  sheet(`<div class="pad">${dh('Reading your files')}<p>One moment.</p></div>`);
  const sts = [], errs = [];
  for (const f of files) {
    try {
      if (/\.json$/i.test(f.name)) { const j = JSON.parse(await f.text()); if (j.kind !== 'steenkamp-money' || !Array.isArray(j.ops)) throw new Error('This is not a file for this page.'); if (files.length === 1) return loadPack(j); errs.push([f.name, 'Load update files one at a time.']); continue; }
      let bufs = [await f.arrayBuffer()]; if (/\.zip$/i.test(f.name)) { bufs = await unzip(bufs[0]); if (!bufs.length) throw new Error('There is no PDF inside that zip.'); }
      if (!pdfjs) { pdfjs = await import('./vendor/pdf.min.js'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.js', import.meta.url).href; }
      for (const u of bufs) sts.push({ ...parse(await pdfLines(pdfjs, new Uint8Array(u))), file: f.name });
    } catch (e) { errs.push([f.name, e.name === 'PasswordException' ? 'This PDF has a password. Open it, print it to a new PDF and load that one.' : e.message]); }
  }
  review(sts, errs);
}
function loadPack(j) {
  sheet(`<div class="pad">${dh(esc(j.title || 'Update'))}<p>${esc(j.about || '')}</p><p class="soft">${j.ops.length} changes. Things already on the page with the same name are updated.</p><div class="df"><button class="btn go">Load it</button></div></div>`);
  $('.go', dlg).onclick = () => { save(j.ops, 'Loaded'); close(); location.hash = 'home'; };
}
async function unzip(buf) { // just enough to get the PDFs out of a bank's zip
  const v = new DataView(buf), out = []; let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return out;
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
    const flag = v.getUint16(p + 8, true), how = v.getUint16(p + 10, true), len = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)), at = v.getUint32(p + 42, true);
    if (/\.pdf$/i.test(name)) { if (flag & 1) throw new Error('This zip has a password. Unzip it first, then load the PDF.'); const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), d = buf.slice(s, s + len); out.push(how === 8 ? await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : d); }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
const keyOf = (acc, r, n) => ['s', acc, r.date, Math.round(r.amt * 100), merchant(r.desc).replace(/ /g, '-').slice(0, 30), n].join(':');
function review(sts, errs) {
  const have = new Set(S.tx.map(t => t.id)), used = new Set(), hand = S.tx.filter(t => t.src === 'hand' && !t.acc), rows = []; let skip = 0, joined = 0;
  const own = S.settings.own || [];
  for (const s of sts) { // the last four digits decide whose account it is, because banks rename accounts
    const l4 = S.settings.last4 || {}, own4 = Object.keys(l4).find(k => l4[k] && l4[k] === s.last4); if (own4) s.account = own4; else if (s.interim) { const od = find('debts', 'overdraft'); if (od && (od.history || []).some(h => Math.abs(h.b + s.open) < .01)) s.account = 'fusion'; }
    const early = s.interim ? [] : S.tx.filter(x => x.im && x.acc === s.account), seen = {};
    for (const r of s.rows) {
      const b = keyOf(s.account, r, ''), n = seen[b] = (seen[b] || 0) + 1, id = keyOf(s.account, r, n);
      if (have.has(id)) { skip++; continue; } have.add(id);
      const e = early.findIndex(x => Math.abs(Math.abs(x.amount) - Math.abs(r.amt)) < .01 && Math.abs(gap(x.date, r.date)) <= 5); if (e >= 0) { early.splice(e, 1); skip++; continue; } // already came in on an interim statement
      let cat = categorise(r, S.rules, S.bills, own); if (cat === 'income') { const inc = S.incomes.find(x => x.match && x.match.split(',').some(w => w.trim() && r.raw.toLowerCase().includes(w.trim().toLowerCase()))); if (inc) cat = 'inc:' + inc.id; }
      if (cat.startsWith('bill:') && r.amt < 0) { // two bills can share the same bank wording, like one bill paid in halves: take the one not yet paid, then the closest amount
        const c = cycOf(r.date), b0 = find('bills', cat.slice(5)), kin = b0?.match ? S.bills.filter(b => b.match === b0.match && amt(b, c) > 0) : [];
        if (kin.length > 1) { const done = b => [...S.tx, ...rows].some(t => t.src === 'bank' && t.cat === 'bill:' + b.id && cycOf(t.date) === c) || S.marks.some(m => m.id === `${c}:${b.id}` && m.who === 'the bank') ? 1 : 0, off = b => Math.abs(amt(b, c) - Math.abs(r.amt)); cat = 'bill:' + [...kin].sort((x, y) => done(x) - done(y) || off(x) - off(y))[0].id; }
      }
      const row = { id, date: r.date, amount: Math.abs(r.amt), note: r.desc, cat, who: ACC[s.account][0], acc: s.account, src: 'bank', in: r.amt > 0, ...(s.interim ? { im: true } : {}) };
      if (!row.in) { const h = hand.find(t => !used.has(t.id) && Math.abs(t.amount - row.amount) < .01 && Math.abs(gap(t.date, row.date)) <= 4); if (h) { used.add(h.id); row.join = h; joined++; } }
      rows.push(row);
    }
  }
  const cats = [...S.budgets.map(b => [b.id, b.name]), ...S.bills.map(b => ['bill:' + b.id, b.name + ' (bill)']), ['fees', 'Bank fees and interest'], ['transfer', 'Own accounts'], ['income', 'Extra money in'], ...S.incomes.map(b => ['inc:' + b.id, b.name + ' (income)'])];
  const spend = rows.filter(r => S.budgets.some(b => b.id === r.cat) && !r.join), look = rows.filter(r => !r.join && (r.cat === 'other' || r.cat === 'income')).sort(by(r => r.amount, -1)), rest = rows.filter(r => !r.join && !look.includes(r)).sort(by(r => r.date, -1));
  const tr = r => `<tr><td>${nice(r.date)}</td><td style="overflow-wrap:anywhere">${esc(r.note)}</td><td class="r num ${r.in ? 'ok' : ''}">${r.in ? '+' : ''}${R(r.amount, 2)}</td><td style="min-width:170px"><select class="in" data-row="${esc(r.id)}" aria-label="Category for ${esc(r.note)}">${cats.map(([k, n]) => `<option value="${esc(k)}" ${k === r.cat ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td></tr>`;
  const tb = l => `<div class="tw"><table><thead><tr><th>Date</th><th>What</th><th class="r">Amount</th><th>Goes to</th></tr></thead><tbody>${l.map(tr).join('')}</tbody></table></div>`;
  sheet(`<div class="pad">${dh('Check before saving')}${sts.map(s => `<p>${s.ok ? '<b class="ok">Balances match.</b>' : '<b class="warn">The totals do not add up, so check this one closely.</b>'} ${ACN[s.account]}, ${s.rows.length} transactions up to ${nice(s.date)}.</p>`).join('')}${errs.map(e => `<p class="bad"><b>${esc(e[0])}</b>: ${esc(e[1])}</p>`).join('')}${rows.length ? `<p class="soft">${rows.length - joined} new, ${R(sum(spend, r => r.amount))} of it everyday spending.${skip ? ` ${skip} were already loaded.` : ''}${joined ? ` ${joined} matched something you logged by hand.` : ''}</p>${look.length ? `<h2>Please check these ${look.length}</h2>${tb(look)}` : ''}${rest.length ? `<details><summary style="min-height:44px;cursor:pointer;padding:10px 0">See the other ${rest.length}</summary>${tb(rest)}</details>` : ''}<div class="df"><button class="btn go">Save all</button></div>` : `<p>${skip ? 'Everything in these files is already loaded.' : 'There is nothing to load.'}</p>`}</div>`, true);
  const go = $('.go', dlg); if (!go) return;
  const learn = {};
  dlg.onchange = e => { const id = e.target.dataset?.row; if (!id) return; const r = rows.find(x => x.id === id), k = merchant(r.note); r.cat = e.target.value; if (k && !r.cat.startsWith('inc')) { learn[k] = r.cat; for (const o of rows) if (o !== r && merchant(o.note) === k && o.in === r.in) { o.cat = r.cat; const s = $(`[data-row="${CSS.escape(o.id)}"]`, dlg); if (s) s.value = r.cat; } } };
  go.onclick = () => {
    dlg.onchange = null; const ops = [], bills = {}, paidIn = {}; rows.sort(by(r => r.date));
    for (const r of rows) {
      const { in: isIn, join, ...t } = r;
      if (join) { ops.push(del('tx', join.id), put('tx', { ...t, cat: join.cat, note: join.note || t.note, who: join.who || t.who, slip: join.slip || null, hand: join.id })); continue; }
      if (r.cat === 'income' && isIn) { ops.push(put('tx', t), put('extras', { id: 'x' + r.id, date: r.date, amount: r.amount, note: r.note, who: r.who })); continue; }
      if (r.cat.startsWith('inc:') && isIn) { let c = cycOf(addD(r.date, 3)); const w = r.cat.slice(4); if (paidIn[`${c}:${w}`] || S.marks.some(m => m.id === `${c}:${w}` && gap(m.date, r.date) > 9)) c = shift(c, 1); const id = `${c}:${w}`; paidIn[id] = 1; ops.push(put('tx', t), put('marks', { id, amount: r.amount, date: r.date, who: 'the bank' })); continue; }
      if (isIn && S.budgets.some(b => b.id === r.cat)) t.amount = -t.amount; // a refund
      ops.push(put('tx', t));
      if (r.cat.startsWith('bill:') || r.cat === 'fees') { const b = r.cat === 'fees' ? 'bank' : r.cat.slice(5); if (S.bills.some(x => x.id === b)) { let c = cycOf(r.date); // paid again in the same month after a gap: that is next month's, paid early
        const was = S.marks.find(m => m.id === `${c}:${b}`); if (b !== 'bank' && !isIn && was && gap(was.date, r.date) > 9 && !S.marks.some(m => m.id === `${shift(c, 1)}:${b}`)) c = shift(c, 1);
        const k = `${c}:${b}`, q = bills[k] || (bills[k] = { a: 0, d: r.date }); q.a += isIn ? -r.amount : r.amount; if (r.date > q.d) q.d = r.date; } }
    }
    for (const [k, q] of Object.entries(bills)) { const [c, b] = [k.slice(0, 7), k.slice(8)], old = S.tx.filter(t => t.acc && (b === 'bank' ? t.cat === 'fees' : t.cat === 'bill:' + b) && cycOf(t.date) === c); const a = Math.round((q.a + sum(old, t => t.amount)) * 100) / 100; if (a > 0 && !(b === 'bank' && c >= cycOf(today()))) ops.push(put('marks', { id: k, amount: a, date: q.d, who: 'the bank' })); }
    for (const [k, c] of Object.entries(learn)) ops.push(put('rules', { id: k.replace(/ /g, '-'), cat: c }));
    for (const s of [...sts].sort(by(s => s.date))) { const d = ACC[s.account][1] && find('debts', ACC[s.account][1]); if (d && s.close !== null) { const b = Math.max(0, -s.close); if (!d.date || s.date >= d.date) { const op = balOps(d, b, s.date); local([op]); ops.push(op); } } }
    save(ops, `${rows.length} loaded`); close(); location.hash = 'budget';
  };
}
const pick = () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.pdf,.json,.zip,application/pdf,application/json,application/zip'; i.onchange = () => i.files.length && readFiles([...i.files]); i.click(); };

/* ================= actions ================= */
/* putting the page on a phone: Chrome hands us the install prompt, other browsers need their own menu */
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { ask = null; toast('Money is on your home screen'); });
// the games app installed from jaysteenkamp.com claims every page there, so phones install Money from this address instead
const APPHOST = 'jaysteenkamp.vercel.app', boxed = () => matchMedia('(display-mode:standalone)').matches || !!navigator.standalone;
async function install() {
  if (ask) { const a = ask; ask = null; return a.prompt(); }
  const ios = /iPhone|iPad/.test(navigator.userAgent), there = location.host === APPHOST, android = /Android/.test(navigator.userAgent);
  if (there && boxed()) return sheet(`<form>${dh('It is already on your phone')}<p class="soft">You are using it now.</p></form>`);
  const move = android && !there;
  const steps = ios ? ['Open this page in Safari.', 'Tap the Share button.', 'Tap Add to Home Screen.']
    : move ? ['Tap Open in Chrome.', 'Tap Download to this phone, above the login.', 'Tap Install.']
    : ['Tap the three dots at the top right of Chrome.', 'Tap Add to Home screen or Install app.'];
  sheet(`<form>${dh(ios ? 'Add it from Safari' : move ? 'Download Money' : 'Finish in the menu')}<ol style="padding-left:22px;margin:0;display:grid;gap:10px">${steps.map(t => `<li>${t}</li>`).join('')}</ol>${move ? `<p class="soft">If nothing opens, copy the link and paste it into Chrome.</p><p style="font-weight:700">${APPHOST}/money</p>` : ''}${move ? `<div class="df"><button type="button" class="btn quiet" data-act="copylink">Copy the link</button><a class="btn go" style="text-decoration:none" href="intent://${APPHOST}/money#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2F${APPHOST}%2Fmoney;end">Open in Chrome</a></div>` : ''}</form>`);
}
const ACT = {
  snap: () => pickers[0].click(), gallery: () => pickers[1].click(), fillslip: d => { const p = find('slips', d.id); if (p) txForm(null, p); },
  install, copylink: async () => { const b = $('[data-act=copylink]', dlg); try { await navigator.clipboard.writeText(`https://${APPHOST}/money`); b.textContent = 'Copied'; } catch { b.textContent = 'Not copied'; } },
  close, add: () => txForm(), prev: () => { cyc = shift(cyc, -1); sub = {}; draw(); }, next: () => { cyc = shift(cyc, 1); sub = {}; draw(); }, now: () => { cyc = cycOf(today()); draw(); },
  tick(d) {
    const id = `${d.c}:${d.id}`, m = find('marks', id), b = find('bills', d.id) || find('incomes', d.id);
    if (m) save(del('marks', id), 'Marked as not paid'); else { const isB = !!find('bills', d.id), ops = [put('marks', { id, amount: amt(b, d.c), date: today(), who: ME.name })]; save(ops, isB ? `${b.name} paid` : `${b.name} received`); }
    if (dlg.open && checkin.redraw) checkin.redraw();
  },
  bill: d => planForm('bills', find('bills', d.id)), newbill: () => planForm('bills', null, 'a bill'), inc: d => planForm('incomes', find('incomes', d.id)), newinc: () => planForm('incomes', null, 'regular income'),
  extra: d => { const x = find('extras', d.id); form('Money in', [{ k: 'note', l: 'What', v: x.note, r: 1 }, [{ k: 'amount', l: 'Amount', t: 'money', v: x.amount, r: 1 }, { k: 'date', l: 'Date', t: 'date', v: x.date, r: 1 }]], v => save(put('extras', { ...x, ...v }), 'Saved'), () => save(del('extras', x.id), 'Deleted')); },
  tx: d => txForm(find('tx', d.id)), cat: d => { sub.cat = d.id; sub.all = 0; draw(); }, all: () => { sub.all = 1; draw(); }, bud: d => budForm(find('budgets', d.id)), newbud: () => budForm(),
  debt: d => debtForm(find('debts', d.id)), newdebt: () => debtForm(), bal: d => { const x = find('debts', d.id); form(esc(x.name), [{ k: 'b', l: 'Owed today', t: 'money', v: x.balance, r: 1 }], v => save(balOps(x, v.b), v.b < x.balance ? `Down ${R(x.balance - v.b)}. Keep going.` : 'Updated')); },
  newfuel: () => fuelForm(), fuelrow: d => fuelForm(find('fuel', d.id)), newcar: () => form('Add a vehicle', [{ k: 'name', l: 'Name', r: 1 }], v => save(put('vehicles', { id: uid(), name: v.name }), 'Added')),
  goal: d => goalForm(find('goals', d.id)), newgoal: () => goalForm(), addgoal: d => { const g = find('goals', d.id); form(`Add to ${esc(g.name)}`, [{ k: 'a', l: 'Amount', t: 'money', r: 1, h: 'Use a minus to take money out.' }], v => save(put('goals', { id: g.id, saved: Math.max(0, (g.saved || 0) + v.a) }), 'Added')); },
  client: d => clientForm(find('clients', d.id)), newclient: () => clientForm(), inv: d => invForm(find('invoices', d.id)), newinv: () => invForm(),
  invpaid: d => { const i = find('invoices', d.id); save([put('invoices', { id: i.id, paid: today() }), put('extras', { id: 'inv-' + i.id, date: today(), amount: i.amount, note: i.desc, who: ME.name })], `${R(i.amount)} in. Well done.`); },
  troll: d => { const x = find('shopping', d.id); save(put('shopping', { id: x.id, done: !x.done })); }, item: d => { const x = find('shopping', d.id); form(esc(x.name), [[{ k: 'price', l: 'Price each', t: 'money', v: x.price || '' }, { k: 'qty', l: 'How many', t: 'money', v: x.qty }]], v => save([put('shopping', { id: x.id, price: v.price, qty: v.qty || 1 }), ...(v.price ? [price(x.name, v.price)] : [])], 'Saved'), () => save(del('shopping', x.id), 'Removed')); },
  checkout: () => { const l = S.shopping.filter(x => x.done), t = Math.round(sum(l, x => x.price * x.qty) * 100) / 100; form('Done shopping', [{ k: 'amount', l: 'Total on the slip', t: 'money', v: t || '', r: 1 }, { k: 'note', l: 'Which shop', r: 1 }], v => { if (!v.amount) throw new Error('Enter the total.'); save([put('tx', { id: uid(), date: today(), amount: v.amount, cat: 'groceries', note: v.note, who: ME.name, src: 'hand' }), ...l.map(x => del('shopping', x.id))], `${R(v.amount)} added to groceries`); }, null, 'Add to groceries'); },
  startcheck: checkin, pickfile: pick,
  pass: () => form('Choose a new password', [{ k: 'old', l: 'Current password', t: 'pass', ac: 'current-password', r: 1 }, { k: 'new', l: 'New password', t: 'pass', ac: 'new-password', min: 10, r: 1, h: 'At least 10 characters. A short sentence works well.' }], async v => { await api('password', v); ME.starter = false; toast('Password changed'); draw(); }),
  payday: () => form('Payday', [{ k: 'payday', l: 'Day of the month', t: 'money', v: pay(), r: 1 }], v => { const p = Math.round(v.payday); if (p < 2 || p > 28) throw new Error('Choose a day from 2 to 28.'); cyc = null; save({ op: 'settings', item: { payday: p } }, 'Saved'); }),
  target: () => form('Business target', [{ k: 't', l: 'Rand each month', t: 'money', v: S.settings.bizTarget || 10000, r: 1 }], v => save({ op: 'settings', item: { bizTarget: v.t } }, 'Saved')),
  loan: d => loanForm(find('loans', d.id)), newloan: () => loanForm(),
  allpays: d => { showPays.has(d.id) ? showPays.delete(d.id) : showPays.add(d.id); draw(); },
  loanbal: d => { const x = find('loans', d.id); form(esc(x.name), [[{ k: 'b', l: 'Balance on the statement', t: 'money', v: x.balance, r: 1 }, { k: 'date', l: 'Statement date', t: 'date', v: today(), r: 1 }], [{ k: 'rate', l: 'Interest %', t: 'money', v: x.rate }, { k: 'instalment', l: 'Instalment', t: 'money', v: x.instalment }]], v => save(put('loans', { id: x.id, pays: [...(x.pays || []), ...settle(x, v)], balance: v.b, date: v.date, rate: v.rate, instalment: v.instalment, est: false, history: [...(x.history || []).filter(h => h.d !== v.date), { d: v.date, b: v.b }] }), 'Updated')); },
  updoc: () => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.accept = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx,.zip'; i.onchange = () => i.files.length && upForm([...i.files]); i.click(); },
  dl: async d => { const x = find('docs', d.id); try { const a = await pull(x); if (a) { give(a, fname(x), MIME[x.ext]); toast('Downloaded'); } } catch (e) { toast(e.message); } },
  dlpick: () => getMany(S.docs.filter(d => picks.has(d.id)), `Documents-${today()}.zip`),
  pack: d => { const mine = S.docs.filter(x => x.who === d.id || x.who === 'Both').sort(by(x => x.date || x.at, -1)); getMany(FICA.flatMap(([k, , , old]) => mine.filter(x => x.kind === k && (!old || !x.date || gap(x.date, today()) <= old))), `FICA-${d.id}-${today()}.zip`); },
  doc: d => { const x = find('docs', d.id); form('Document', [{ k: 'name', l: 'Name', v: x.name, r: 1 }, [{ k: 'kind', l: 'Type', t: 'select', o: KINDS, v: x.kind }, { k: 'who', l: 'Whose', t: 'select', o: [...WHO, ['Both', 'Both']], v: x.who }], { k: 'date', l: 'Date on it', t: 'date', v: x.date }], v => save(put('docs', { id: x.id, ...v }), 'Saved'), async () => { const go = () => fetch(`/api/money?a=doc&id=${x.id}`, { method: 'DELETE', headers: { 'X-Money': '1' } }); await 0; let r = await go(); if (r.status === 403) { if (!await unlock()) return; r = await go(); } if (r.ok) { picks.delete(x.id); save(del('docs', x.id), 'Deleted'); } else toast('Could not delete it.'); }); },
  still: () => { const r = document.documentElement, v = r.dataset.still === '1' ? '' : '1'; r.dataset.still = v; try { localStorage.setItem(STILL, v); } catch {} wake(); draw(); },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = `steenkamp-money-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  logout: async () => { if (queue.length) { await flush(); if (queue.length) return toast('Wait until everything is saved.'); } await api('logout', {}); location.reload(); }
};
const price = (name, p) => put('prices', { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'item', name, price: p });
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { location.hash = g.dataset.go; return; }
  const a = e.target.closest('[data-act]'); if (a && ACT[a.dataset.act]) { if (a.tagName === 'BUTTON' && a.type === 'submit' && a.closest('form')) e.preventDefault(); ACT[a.dataset.act](a.dataset); }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'shopadd') return; e.preventDefault(); const f = e.target, n = f.name.value.trim(), k = S.prices.find(p => p.name.toLowerCase() === n.toLowerCase()), p = val(f.price.value) || k?.price || 0;
  if (!n) return; save([put('shopping', { id: uid(), name: n, price: p, qty: 1, done: false, at: new Date().toISOString() }), ...(p ? [price(k?.name || n, p)] : [])]); $('#shopadd [name=name]').focus();
});
document.addEventListener('input', e => { const l = e.target.dataset?.loan; if (l) { const x = +e.target.value; $('#lx-' + CSS.escape(l)).textContent = R(x); $('#ls-' + CSS.escape(l)).textContent = loanSay(find('loans', l), x); } });
document.addEventListener('change', e => { const l = e.target.dataset?.loan, p = e.target.dataset?.pick; if (l) save(put('loans', { id: l, extra: +e.target.value })); if (p) { e.target.checked ? picks.add(p) : picks.delete(p); draw(); } });
document.addEventListener('input', e => { if (e.target.id !== 'extra') return; const x = +e.target.value; $('#exv').textContent = R(x); $('#exs').textContent = extraSay(payoff(x), payoff(0), x); });
document.addEventListener('change', e => { if (e.target.id === 'extra') save({ op: 'settings', item: { extraDebt: +e.target.value } }); });

/* ================= way in ================= */
const face = '<svg class="gd" viewBox="0 0 400 400" aria-hidden="true"><circle cx="200" cy="200" r="190" fill="#143A56"/>' + Array.from({ length: 12 }, (_, i) => `<path d="M${pt(i % 3 ? 158 : 146, i * 30)}L${pt(176, i * 30)}" stroke="#E9F1EC" stroke-width="${i % 3 ? 6 : 12}"/>`).join('') + `<path d="M200 200L${pt(96, 300)}" stroke="#E9F1EC" stroke-width="16" stroke-linecap="round"/><path d="M200 200L${pt(136, 48)}" stroke="#FF7A3D" stroke-width="12" stroke-linecap="round"/><circle cx="200" cy="200" r="17" fill="#FF7A3D"/></svg>`;
async function gate(again) {
  $('#app').hidden = true; if (dlg.open) close(); const g = $('#gate'); g.hidden = false;
  let ready = true; try { ready = (await api('status')).ready; } catch (e) { g.innerHTML = `<form>${face}<h1>Steenkamp</h1><p>${esc(e.message)}</p></form>`; return; }
  const f = (h, b, l) => { g.innerHTML = `<form>${face}<h1>${h}</h1>${b}<p class="err" role="alert"></p><button class="btn go">${l}</button></form>`; if (location.host === APPHOST && !boxed()) $('h1', g).insertAdjacentHTML('afterend', '<button type="button" class="btn" data-act="install">Download to this phone</button>'); return $('form', g); };
  const run = (fm, a, get) => fm.onsubmit = async e => { e.preventDefault(); const b = $('.go', fm), er = $('.err', fm); b.disabled = true; er.textContent = ''; try { await api(a, get(fm.elements)); g.innerHTML = ''; await start(); } catch (x) { er.textContent = x.message; b.disabled = false; } };
  if (!ready) return run(f('First-time setup', `<p class="soft">Do this once. After this, you each log in with your own password.</p>${field({ k: 'admin', l: 'Your website admin password', t: 'pass', ac: 'off', r: 1, h: 'The one you use for jaysteenkamp.com/admin.' })}${field({ k: 'jay', l: 'New password for Jay', t: 'pass', ac: 'new-password', min: 10, r: 1, h: 'At least 10 characters.' })}${field({ k: 'mel', l: 'Starter password for Mel', t: 'pass', ac: 'new-password', min: 10, r: 1, h: 'She will be asked to choose her own.' })}`, 'Set up'), 'setup', e => ({ admin: e.admin.value, jay: e.jay.value, mel: e.mel.value }));
  let w = 'jay'; try { w = localStorage.getItem('money-who') || 'jay'; } catch {}
  run(f('Steenkamp', `<p class="soft">${again ? 'Please log in again.' : 'Who is this?'}</p><div class="who">${[['jay', 'Jay'], ['mel', 'Mel']].map(([k, n]) => `<label><input type="radio" name="user" value="${k}" ${k === w ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>${field({ k: 'password', l: 'Password', t: 'pass', ac: 'current-password', r: 1 })}`, 'Log in'), 'login', e => { try { localStorage.setItem('money-who', e.user.value); } catch {} return { user: e.user.value, password: e.password.value }; });
}
async function start() {
  try { const r = await api('state'); S = r.state; V = r.v; ME = r.me; } catch (e) { if (e.status === 401) return gate(); throw e; }
  local(queue); $('#gate').hidden = true; $('#gate').innerHTML = ''; $('#app').hidden = false; draw(); flush();
}
start().catch(e => { const m = e.status === 503 ? e.message : 'The page could not load. Check your signal and try again.'; $('#gate').innerHTML = `<form>${face}<h1>Steenkamp</h1><p>${esc(m)}</p><button class="btn go">Try again</button></form>`; $('#gate form').onsubmit = () => location.reload(); });
