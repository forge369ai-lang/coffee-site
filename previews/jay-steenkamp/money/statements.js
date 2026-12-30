// Reads bank statement PDFs in the browser. The PDF itself never leaves the device.
const MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const pad = n => String(n).padStart(2, '0');
const num = s => parseFloat(s.replace(/[ ,]/g, ''));
const r2 = n => Math.round(n * 100) / 100;

export async function pdfLines(pdfjs, data) {
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise;
  const out = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent();
    const its = items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, s: i.str }));
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const i of its) { const r = rows.find(q => Math.abs(q.y - i.y) < 2.2); if (r) r.i.push(i); else rows.push({ y: i.y, i: [i] }); }
    for (const r of rows) {
      r.i.sort((a, b) => a.x - b.x);
      let s = '', end = null;
      for (const i of r.i) { if (end !== null) { const g = i.x - end; s += g > 6 ? '  ' : g > 0.8 ? ' ' : ''; } s += i.str || i.s; end = i.x + i.w; }
      out.push(s.trim());
    }
  }
  return out;
}

const clean = d => d.replace(/\d{6}\*\d+|\d{6,}\S*/g, '').replace(/\b\d\d (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*$/, '').replace(/^(POS Purchase|Fuel Purchase|FNB App|Internet|Payshap Account Off-Us|Magtape Debit|DebiCheck|Rtc Express Pmt To)\s+/i, '').replace(/\s+/g, ' ').trim();

export function parse(lines) {
  const text = lines.join('\n');
  if (/Discovery Bank Limited/i.test(text)) return discovery(lines);
  if (/First National Bank|FNB/i.test(text)) return /CREDIT CARD/i.test(text) && /Payment Due Date/i.test(text) ? fnbCard(lines, text) : fnb(lines, text);
  throw new Error('I can read FNB and Discovery Bank statements. This looks like something else.');
}

function fnb(lines, text) {
  const per = /Statement Period\s*:\s*(\d{1,2}) (\w+) (\d{4}) to (\d{1,2}) (\w+) (\d{4})/i.exec(text);
  if (!per) throw new Error('I could not find the statement period.');
  const m1 = MONTHS.indexOf(per[2].toLowerCase()) + 1, m2 = MONTHS.indexOf(per[5].toLowerCase()) + 1, y1 = +per[3], y2 = +per[6];
  const bal = k => { const m = new RegExp(k + ' Balance\\s+([\\d,]+\\.\\d\\d)\\s?(Cr|Dr)?').exec(text); return m ? num(m[1]) * (m[2] === 'Cr' ? 1 : -1) : null; };
  const open = bal('Opening'), close = bal('Closing');
  const re = /^(\d\d) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(?:(.*?)\s+)?([\d,]+\.\d\d)( ?Cr)?\s+([\d,]+\.\d\d)( ?Cr| ?Dr)?(?:\s+[\d,]+\.\d\d)?$/;
  const rows = []; let sum = 0;
  for (const l of lines) {
    const m = re.exec(l); if (!m) continue;
    const raw = m[3] || '';
    if (/Collection Attempt/i.test(raw)) continue;
    const amt = num(m[4]) * (m[5] ? 1 : -1); sum += amt;
    const mo = MON[m[2]], y = y1 === y2 ? y1 : mo >= m1 ? y1 : y2;
    rows.push({ date: `${y}-${pad(mo)}-${m[1]}`, raw, desc: clean(raw) || 'Bank charge', amt });
  }
  const account = /ASPIRE/i.test(text) ? 'mel' : /FUSION/i.test(text) ? 'fusion' : /BUSINESS/i.test(text) ? 'business' : 'fnb';
  return { account, rows, close, date: `${y2}-${pad(m2)}-${pad(per[4])}`, ok: open !== null && close !== null && Math.abs(open + sum - close) < 0.02 };
}

function fnbCard(lines, text) {
  const sd = /Statement Date\s*:?\s*(\d{1,2}) (\w{3}) (\d{4})/i.exec(text);
  if (!sd) throw new Error('I could not find the statement date.');
  const sm = MON[sd[2]], sy = +sd[3];
  const M = '(\\d{1,3}(?: \\d{3})*\\.\\d\\d)';
  const ob = new RegExp('Opening Balance\\s+' + M + '\\s?(Cr)?').exec(text), cb = new RegExp('Closing Balance\\s+' + M + '\\s?(Cr)?').exec(text);
  const re = new RegExp('^(\\d\\d) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\\s+(?:(.*?)\\s+)?' + M + '\\s?(Cr)?$');
  const rows = []; let sum = 0;
  for (const l of lines) {
    const m = re.exec(l); if (!m) continue;
    const amt = num(m[4]) * (m[5] ? 1 : -1); sum += amt;
    const mo = MON[m[2]];
    rows.push({ date: `${mo > sm ? sy - 1 : sy}-${pad(mo)}-${m[1]}`, raw: m[3] || '', desc: clean(m[3] || '') || 'Bank charge', amt });
  }
  const o = ob ? -num(ob[1]) * (ob[2] ? -1 : 1) : null, c = cb ? -num(cb[1]) * (cb[2] ? -1 : 1) : null;
  return { account: 'fnbcard', rows, close: c, date: `${sy}-${pad(sm)}-${pad(sd[1])}`, ok: o !== null && c !== null && Math.abs(o + sum - c) < 0.02 };
}

function discovery(lines) {
  const re = /^(\d{4}-\d\d-\d\d)\s+(.*?)\s+(?:R ?([\d,]+\.\d\d)\s+)?R ?([\d,]+\.\d\d)(-?)$/;
  const rows = []; let prev = null, ok = true, close = null, date = null;
  for (const l of lines) {
    const m = re.exec(l); if (!m) continue;
    const bal = num(m[4]) * (m[5] ? -1 : 1);
    if (m[3]) {
      const amt = prev === null ? -num(m[3]) : r2(bal - prev);
      if (Math.abs(Math.abs(amt) - num(m[3])) > 0.011) ok = false;
      rows.push({ date: m[1], raw: m[2], desc: clean(m[2]), amt });
    }
    prev = bal; close = bal; date = m[1];
  }
  if (!rows.length) throw new Error('I could not find any transactions.');
  return { account: 'discovery', rows, close, date, ok };
}

// First match wins. "x" lists move money between your own accounts, so they never count as spending.
const RULES = [
  ['fees', /interest|dr int|^int on|byc debit|declined fee|payment fee|facility fee|account fee|bank charge|vitality money/i],
  ['transfer', /to loan|from loan|fnbcc|payment thank you|payment to investment/i],
  ['eating', /grill|kfc|debonair|steers|nando|mugg|tapas|caf[eé]|coffee|panarot|restaur|blend country|buoniss|the farm|padstal|illy|sweet treat|german smoke|bell taver|naughty|ae the waves|wimpy|spur|pizza|burger/i],
  ['uber', /uber/i],
  ['fuel', /fuel|ssk|ae knysna|ae george|shell|engen|sasol|caltex|astron|\bbp\b|easycare/i],
  ['power', /electric|lpg|\bgas\b/i],
  ['health', /dischem|dis-chem|clicks|healing|health|pharm/i],
  ['groceries', /fresh x|woolworth|checkers|spar|flm|food lover|pnp|pick n|prestige|meat|abatt|valley org|liquor|shoprite/i]
];
export const merchant = d => d.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 2).join(' ');
export function categorise(row, rules, bills, own = []) {
  const k = merchant(row.desc), learned = rules.find(r => r.id === k.replace(/ /g, '-'));
  if (learned) return learned.cat;
  const hay = row.raw + ' ' + row.desc;
  for (const b of bills) if (row.amt < 0 && b.match && b.match.split(',').some(w => w.trim() && hay.toLowerCase().includes(w.trim().toLowerCase()))) return 'bill:' + b.id;
  // "own" is a private list of words that mark transfers between this family's own accounts.
  if (own.some(w => w && hay.toLowerCase().includes(w.toLowerCase()))) return 'transfer';
  if (row.amt > 0) return /from loan|payment thank you|interest/i.test(hay) ? 'transfer' : 'income';
  for (const [c, re] of RULES) if (re.test(hay)) return c;
  return 'other';
}
