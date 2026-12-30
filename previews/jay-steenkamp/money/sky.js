// A live star chart of the southern sky. Real star positions, turned to the current time,
// looking south from the Cape. Milky Way included.
const LAT = -34, LON = 23, D = Math.PI / 180;
const S = { // name: [right ascension in hours, declination in degrees, brightness (lower is brighter)]
  acrux: [12.443, -63.1, .8], mimosa: [12.795, -59.69, 1.25], gacrux: [12.519, -57.11, 1.6], imai: [12.252, -58.75, 2.8],
  rigil: [14.66, -60.83, -.3], hadar: [14.064, -60.37, .6], ecen: [13.665, -53.47, 2.3], zcen: [13.926, -47.29, 2.55], menkent: [14.111, -36.37, 2.06], gcen: [12.692, -48.96, 2.2], dcen: [12.139, -50.72, 2.6], hcen: [14.592, -42.16, 2.3],
  canopus: [6.399, -52.7, -.7], miap: [9.22, -69.72, 1.7], avior: [8.375, -59.51, 1.9], aspid: [9.285, -59.28, 2.2], tcar: [10.716, -64.39, 2.7],
  gvel: [8.159, -47.34, 1.8], dvel: [8.745, -54.71, 1.95], kvel: [9.369, -55.01, 2.5], lvel: [9.133, -43.43, 2.2], mvel: [10.78, -49.42, 2.7],
  achernar: [1.629, -57.24, .5], ankaa: [.438, -42.31, 2.4], fomal: [22.961, -29.62, 1.2], peacock: [20.427, -56.74, 1.9],
  betel: [5.919, 7.41, .5], rigel: [5.242, -8.2, .1], bella: [5.419, 6.35, 1.6], saiph: [5.796, -9.67, 2.1], alnitak: [5.679, -1.94, 1.8], alnilam: [5.604, -1.2, 1.7], mintaka: [5.533, -.3, 2.2],
  sirius: [6.752, -16.72, -1.46], mirzam: [6.378, -17.96, 2], wezen: [7.14, -26.39, 1.8], adhara: [6.977, -28.97, 1.5], aludra: [7.402, -29.3, 2.45],
  antares: [16.49, -26.43, 1], dsch: [16.005, -22.62, 2.3], acrab: [16.091, -19.81, 2.6], psco: [15.981, -26.11, 2.9], tsco: [16.598, -28.22, 2.8], esco: [16.836, -34.29, 2.3], musco: [16.864, -38.05, 3], zsco: [16.91, -42.36, 3.4], hsco: [17.203, -43.24, 3.3], sargas: [17.622, -43, 1.9], isco: [17.793, -40.13, 3], ksco: [17.708, -39.03, 2.4], shaula: [17.56, -37.1, 1.6],
  atria: [16.811, -69.03, 1.9], btra: [15.919, -63.43, 2.85], gtra: [15.315, -68.68, 2.9], alnair: [22.137, -46.96, 1.7], bgru: [22.711, -46.88, 2.1], ggru: [21.899, -37.36, 3],
  bhyi: [.429, -77.25, 2.8], ahyi: [1.98, -61.57, 2.9], ghyi: [3.787, -74.24, 3.2],
  kausa: [18.403, -34.38, 1.85], nunki: [18.921, -26.3, 2], ascella: [19.044, -29.88, 2.6], kausm: [18.35, -29.83, 2.7], kausb: [18.466, -25.42, 2.8], phisgr: [18.761, -26.99, 3.2], gsgr: [18.097, -30.42, 3], tsgr: [19.116, -27.67, 3.3]
};
const LINES = 'acrux-gacrux mimosa-imai rigil-hadar hadar-ecen ecen-zcen zcen-hcen zcen-menkent ecen-gcen gcen-dcen canopus-avior avior-aspid aspid-tcar tcar-miap gvel-dvel dvel-kvel kvel-mvel mvel-lvel lvel-gvel betel-bella bella-mintaka mintaka-alnilam alnilam-alnitak alnitak-betel alnitak-saiph saiph-rigel rigel-mintaka sirius-mirzam sirius-wezen wezen-adhara wezen-aludra acrab-dsch dsch-psco dsch-antares antares-tsco tsco-esco esco-musco musco-zsco zsco-hsco hsco-sargas sargas-isco isco-ksco ksco-shaula atria-btra btra-gtra gtra-atria alnair-bgru alnair-ggru bhyi-ahyi bhyi-ghyi ghyi-ahyi gsgr-kausm kausm-kausb kausb-phisgr phisgr-kausm phisgr-nunki nunki-tsgr tsgr-ascella ascella-phisgr ascella-kausa kausa-gsgr kausa-kausm'.split(' ').map(l => l.split('-'));
const vec = (ra, dec) => [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)];
const gal = (l, b) => { // galactic to sky coordinates
  const a = (122.93 - l) * D, p = 27.13 * D, B = b * D, dec = Math.asin(Math.sin(B) * Math.sin(p) + Math.cos(B) * Math.cos(p) * Math.cos(a));
  return vec(192.86 + Math.atan2(Math.cos(B) * Math.sin(a), Math.sin(B) * Math.cos(p) - Math.cos(B) * Math.sin(p) * Math.cos(a)) / D, dec / D);
};
let seed = 369; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bell = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
const BR = Object.fromEntries(Object.entries(S).map(([k, [r, d, m]]) => [k, { v: vec(r * 15, d), m }]));
const DUST = [], GLOW = [];
for (let i = 0; i < 1000; i++) DUST.push({ v: vec(rnd() * 360, Math.asin(rnd() * 2 - 1) / D), r: .35 + rnd() ** 3 * .9, a: .22 + rnd() * .5, w: rnd() });
// Milky Way: thousands of fine stars, denser towards the galaxy's centre, with a dark lane down the middle
for (let i = 0; i < 5200; i++) { const l = rnd() * 360, c = Math.cos(l * D) * .5 + .5; if (rnd() > .35 + c * .65) continue; const B = bell() * (9 + c * 7), lane = Math.abs(B - 1.5 * Math.sin(l * D * 3)) < 1.6 && rnd() < .75; if (!lane) DUST.push({ v: gal(l, B), r: .28 + rnd() ** 6 * .95, a: .22 + rnd() * .55, w: rnd() }); }
for (let i = 0; i < 260; i++) { const l = rnd() * 360, c = Math.cos(l * D) * .5 + .5, B = bell() * 8; GLOW.push({ v: gal(l, B), s: 26 + rnd() * 74, a: (.02 + c * .045) * (.4 + rnd() * .6) * (Math.abs(B) < 1.4 ? .35 : 1), h: rnd() < .3 + c * .2 ? 1 : 0 }); }

export function sky(el) {
  const back = el.appendChild(document.createElement('canvas')), front = el.appendChild(document.createElement('canvas'));
  const b = back.getContext('2d'), f = front.getContext('2d');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.still === '1';
  const sprite = ['70,190,235', '150,120,235'].map(c => { const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `rgba(${c},1)`); g.addColorStop(.4, `rgba(${c},.35)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return k; });
  let W, H, px, sc, cx, cy, M, bright = {}, pulses = [], raf = 0, last = 0, t0 = performance.now();
  const matrix = ms => { // sky coordinates to screen axes: x right (west), y up, z towards the viewer's gaze
    const lst = (280.46062 + 360.98564737 * (ms / 864e5 + 2440587.5 - 2451545) + LON) * D, cl = Math.cos(lst), sl = Math.sin(lst), sp = Math.sin(LAT * D), cp = Math.cos(LAT * D);
    const E = [-sl, cl, 0], N = [-sp * cl, -sp * sl, cp], Z = [cp * cl, cp * sl, sp], al = 42 * D, c = Math.cos(al), s = Math.sin(al);
    return [E.map(v => -v), N.map((v, i) => v * s + Z[i] * c), N.map((v, i) => -v * c + Z[i] * s)];
  };
  const proj = v => { const z = M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]; if (z < -.35) return null; const k = 2 * sc / (1 + z); return [cx + k * (M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2]), cy - k * (M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2])]; };
  function size() {
    W = innerWidth; H = innerHeight; px = Math.min(devicePixelRatio || 1, 2);
    for (const c of [back, front]) { c.width = W * px; c.height = H * px; }
    b.setTransform(px, 0, 0, px, 0, 0); f.setTransform(px, 0, 0, px, 0, 0);
    sc = Math.max(W, H) * (W < 700 ? .5 : .47); cx = W * .56; cy = H * .5;
  }
  function chart(ms) {
    M = matrix(ms); b.clearRect(0, 0, W, H);
    b.globalCompositeOperation = 'lighter'; const g = Math.max(W, H) / 1100;
    for (const o of GLOW) { const p = proj(o.v); if (!p) continue; const s = o.s * g * 1.7; if (p[0] < -s || p[0] > W + s || p[1] < -s || p[1] > H + s) continue; b.globalAlpha = o.a; b.drawImage(sprite[o.h], p[0] - s, p[1] - s, s * 2, s * 2); }
    b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
    // the chart grid turns around the south celestial pole
    b.lineWidth = 1; const path = (n, fn) => { b.beginPath(); let on = 0; for (let i = 0; i <= n; i++) { const p = proj(fn(i / n)); if (!p) { on = 0; continue; } on ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1]); on = 1; } b.stroke(); };
    for (const d of [-80, -65, -50, -35, -20, -5, 10]) { b.strokeStyle = `rgba(111,227,255,${d === -65 ? .32 : .13})`; path(180, t => vec(t * 360, d)); }
    b.strokeStyle = 'rgba(111,227,255,.095)'; for (let h = 0; h < 24; h += 2) path(40, t => vec(h * 15, -80 + t * 95));
    b.strokeStyle = 'rgba(111,227,255,.34)'; b.beginPath(); for (let a = 0; a < 360; a += 3) { const p = proj(vec(a, -65)), q = proj(vec(a, a % 15 ? -64.2 : -62.6)); if (p && q) { b.moveTo(...p); b.lineTo(...q); } } b.stroke();
    for (const o of DUST) { const p = proj(o.v); if (!p || p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue; b.fillStyle = `rgba(${o.w < .15 ? '255,214,180' : '205,235,255'},${o.a})`; b.beginPath(); b.arc(p[0], p[1], o.r * 1.15, 0, 7); b.fill(); }
    bright = {}; for (const k in BR) { const p = proj(BR[k].v); if (p) bright[k] = p; }
    b.strokeStyle = 'rgba(111,227,255,.55)'; b.lineWidth = 1.2; b.beginPath();
    for (const [x, y] of LINES) { const p = bright[x], q = bright[y]; if (!p || !q) continue; const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = Math.min(7, d / 3) / d; b.moveTo(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u); b.lineTo(q[0] - (q[0] - p[0]) * u, q[1] - (q[1] - p[1]) * u); } b.stroke();
  }
  function stars(t) {
    f.clearRect(0, 0, W, H);
    let i = 0; for (const k in bright) {
      const [x, y] = bright[k], m = BR[k].m, r = Math.max(1, 3.3 - m * .66), tw = still() ? 1 : .78 + .22 * Math.sin(t / 700 + i++ * 2.1), warm = k === 'betel' || k === 'antares' || k === 'gacrux';
      f.globalAlpha = tw * .5; f.drawImage(sprite[0], x - r * 6, y - r * 6, r * 12, r * 12);
      f.globalAlpha = tw; f.fillStyle = warm ? '#FFC49B' : '#EAF9FF'; f.beginPath(); f.arc(x, y, r, 0, 7); f.fill();
    }
    f.globalAlpha = 1; if (still()) return;
    if (pulses.length < 4 && Math.random() < .03) { const l = LINES[Math.floor(Math.random() * LINES.length)]; if (bright[l[0]] && bright[l[1]]) pulses.push({ l, t }); }
    pulses = pulses.filter(p => t - p.t < 1500);
    for (const p of pulses) { const a = bright[p.l[0]], z = bright[p.l[1]], k = (t - p.t) / 1500; if (!a || !z) continue; const at = q => [a[0] + (z[0] - a[0]) * q, a[1] + (z[1] - a[1]) * q], h = at(k), e = at(Math.max(0, k - .28)), g = f.createLinearGradient(...e, ...h); g.addColorStop(0, 'rgba(255,122,61,0)'); g.addColorStop(1, 'rgba(255,170,120,.95)'); f.strokeStyle = g; f.lineWidth = 2; f.beginPath(); f.moveTo(...e); f.lineTo(...h); f.stroke(); }
  }
  let drawn = 0, intro = true;
  function tick(t) {
    raf = 0; const now = Date.now();
    if (intro) { const k = Math.min(1, (t - t0) / 2600), e = 1 - (1 - k) ** 4; chart(now - (1 - e) * 2.2 * 36e5); drawn = t; if (k >= 1) intro = false; stars(t); }
    else if (t - last > 40) { if (t - drawn > 30000) { chart(now); drawn = t; } stars(t); last = t; }
    if (!document.hidden && !still()) raf = requestAnimationFrame(tick);
  }
  function go() { if (raf) cancelAnimationFrame(raf); raf = 0; if (still()) { intro = false; chart(Date.now()); stars(0); } else raf = requestAnimationFrame(tick); }
  let rz; addEventListener('resize', () => { if (innerWidth === W && Math.abs(innerHeight - H) < 140) return; clearTimeout(rz); rz = setTimeout(() => { size(); chart(Date.now()); drawn = performance.now(); go(); }, 120); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { drawn = 0; go(); } });
  size(); go(); return go;
}
