/* Civil — Structural Analysis: AI Structural Behaviour Reverse Engineering (AI for Engineering, v1.0, Y. Ajra)
   A beam with partially fixed (rotational-spring) supports is proof-loaded at midspan and two dial gauges are read.
   Students identify its Young's modulus E and its end-fixity factor r by beam theory, then with a regression model
   trained in the browser. The "virtual lab" is a finite-element model of the beam on its real (slightly compressible)
   bearings; the textbook inversion assumes rigid bearings and perfect gauges. No MATLAB needed. */
(function (root) {
  'use strict';
  const C = root.Common;
  const B = 40, HS = [25, 30, 35], SIGMA = 60e6, NEL = 12, NHID = 500, MIN_MANUAL = 3;
  const ER = [70, 210], LEVELS = [0.25, 0.5, 0.75, 1.0], GAUGES = [1 / 6, 1 / 4, 1 / 3], STD = { level: 0.5, a: 0.25 };
  const aLabel = a => { const n = Math.round(1 / a); return Math.abs(1 / n - a) < 1e-3 ? 'L/' + n : a.toFixed(3) + 'L'; };
  const inertia = h => B * h ** 3 / 12;                                   // mm^4
  const rated = (L, h) => 8 * SIGMA * inertia(h) * 1e-12 / (L * h / 1000);   // N, midspan point load at allowable stress
  const kFromR = (E, I, L, r) => 2 * E * 1e9 * I * 1e-12 * r / (L * (1 - r)); // N·m/rad

  /* ---------- finite-element model (Euler–Bernoulli, NEL elements, end rotational + vertical springs) ---------- */
  function fe(L, EI, P, k, kv) {
    const N = 2 * (NEL + 1), le = L / NEL, A = Array.from({ length: N }, () => new Float64Array(N + 1));
    const c = EI / le ** 3, ke = [[12, 6 * le, -12, 6 * le], [6 * le, 4 * le * le, -6 * le, 2 * le * le], [-12, -6 * le, 12, -6 * le], [6 * le, 2 * le * le, -6 * le, 4 * le * le]];
    for (let e = 0; e < NEL; e++) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) A[2 * e + i][2 * e + j] += c * ke[i][j];
    A[0][0] += kv; A[2 * NEL][2 * NEL] += kv; A[1][1] += k; A[2 * NEL + 1][2 * NEL + 1] += k; A[NEL][N] = P; // load at the mid node (NEL even), downward positive
    for (let col = 0; col < N; col++) {
      let pv = col; for (let r = col + 1; r < N; r++) if (Math.abs(A[r][col]) > Math.abs(A[pv][col])) pv = r;
      [A[col], A[pv]] = [A[pv], A[col]];
      for (let r = col + 1; r < N; r++) { const f = A[r][col] / A[col][col]; if (f) for (let q = col; q <= N; q++) A[r][q] -= f * A[col][q]; }
    }
    const u = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { let s = A[i][N]; for (let j = i + 1; j < N; j++) s -= A[i][j] * u[j]; u[i] = s / A[i][i]; }
    return x => { const e = Math.min(NEL - 1, Math.floor(x / le + 1e-9)), t = (x - e * le) / le;
      return (1 - 3 * t * t + 2 * t ** 3) * u[2 * e] + le * (t - 2 * t * t + t ** 3) * u[2 * e + 1] + (3 * t * t - 2 * t ** 3) * u[2 * e + 2] + le * (t ** 3 - t * t) * u[2 * e + 3]; };
  }
  const shapeOf = (b, kv) => fe(b.L, b.E * 1e9 * inertia(b.h) * 1e-12, b.P, kFromR(b.E, inertia(b.h), b.L, b.r), kv); // metres, downward

  /* ---------- closed-form beam theory (rigid bearings) ---------- */
  const coef = a => ({ A: a * (3 - 4 * a * a) / 48, Bc: a * (1 - a) / 16, Cc: 1 / 48, D: 1 / 64 });
  const defl = (L, EI, P, r, a) => { const q = coef(a); return P * L ** 3 / EI * (q.A - r * q.Bc); }; // m
  function invert(x) { // x = [L, I, P, a, d2_mm, dm_mm] → {E (GPa), r}
    const [L, I, P, a, d2, dm] = x, q = coef(a), rho = d2 / dm, r = (q.A - rho * q.Cc) / (q.Bc - rho * q.D);
    const EI = P * L ** 3 * (q.Cc - r * q.D) / (dm / 1000); return { E: EI / (I * 1e-12) / 1e9, r };
  }

  /* ---------- per-student data ---------- */
  function params(id) {
    const R = C.rng('AIENG|str|' + id), pick = a => R.pick(a), p = {};
    p.s1 = { L: pick([1.5, 1.8, 2.0, 2.4]), h: pick(HS), E: pick([70, 105, 200]), k: pick([2, 5, 10, 20]) * 1000, P: pick([300, 400, 500, 600]) };
    const s2 = { L: pick([1.6, 2.0, 2.2]), h: pick(HS), E: pick([72, 110, 205]), r: pick([0.3, 0.45, 0.6]), P: pick([400, 500, 600]) }, EI2 = s2.E * 1e9 * inertia(s2.h) * 1e-12;
    s2.dq = C.roundTo(1000 * defl(s2.L, EI2, s2.P, s2.r, 0.25), 0.001); s2.dm = C.roundTo(1000 * defl(s2.L, EI2, s2.P, s2.r, 0.5), 0.001); p.s2 = s2;
    const s3 = { L: pick([1.5, 2.0, 2.5]), h: pick(HS), E: pick([70, 120, 200]), P: pick([300, 400, 500]), kv: pick([800, 1000, 1500]) }, EI3 = s3.E * 1e9 * inertia(s3.h) * 1e-12;
    s3.dm = C.roundTo(1000 * defl(s3.L, EI3, s3.P, 0, 0.5) + s3.P / 2 / s3.kv, 0.001); p.s3 = s3;
    p.bench = { kv: C.roundTo(R.uniform(2500, 4000), 10) * 1000, gg: 1 + (R() < 0.5 ? -1 : 1) * 0.02 }; // N/m, gauge gain (hidden)
    p.seed = Math.floor(R() * 1e9);
    return p;
  }
  function beamSample(R) { return { L: C.roundTo(R.uniform(1.5, 2.5), 0.05), h: R.pick(HS), E: R.uniform(ER[0], ER[1]), r: R.uniform(0.05, 0.95) }; }
  // proof-load test on the bench: FE of the beam on its bearings, two dial gauges (0.01 mm), hidden gauge gain + noise
  function test(p, b, level, a, R, noise) {
    const P = Math.round(level * rated(b.L, b.h) / 10) * 10, f = shapeOf({ ...b, P }, p.bench.kv), g = v => C.roundTo(p.bench.gg * 1000 * v + noise / 10 * R.normal(), 0.01); // noise 0.01 ↔ 1 µm (1σ)
    return [b.L, +inertia(b.h).toFixed(1), P, +a.toFixed(4), g(f(a * b.L)), g(f(b.L / 2)), +b.E.toFixed(3), +b.r.toFixed(4)];
  }
  function genRows(p, id, n, noise) {
    const out = [];
    for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|str|gen|${id}|${i}`); out.push(test(p, beamSample(R), R.pick(LEVELS), R.pick(GAUGES), R, noise)); }
    return out;
  }
  function hiddenSet(p, id, noise) {
    const out = [];
    for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|str|hidden|${id}|${i}`); out.push(test(p, beamSample(R), R.pick(LEVELS), R.pick(GAUGES), R, noise)); }
    return out;
  }
  const FEATS = {
    raw: { label: 'Test data only (6 features)', short: 'test data', f: x => x.slice(0, 6) },
    phys: { label: 'Test data + beam-theory features (9)', short: 'test data + beam-theory features', f: x => { const t = invert(x), c = (v, lo, hi) => isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0; return [...x.slice(0, 6), c(t.E, 0, 600), c(t.r, -1, 2), x[5] > 0 ? x[4] / x[5] : 0]; } }
  };

  /* ---------- sheets ---------- */
  const fmtk = k => +(k / 1000).toFixed(2) + ' kN·m/rad';
  const sh1 = {
    id: 'forward', title: 'Beam with partially fixed supports', short: 'Fixity, end moment, deflections',
    lead: p => { const s = p.s1; return `A ${s.L} m beam (rectangular ${B} × ${s.h} mm, E = ${s.E} GPa) rests on supports that restrain rotation like springs of stiffness k = ${fmtk(s.k)} at each end. A point load P = ${s.P} N acts at midspan. With κ = kL/(2EI), the fixity factor is r = κ/(1 + κ) and the end moment is M = r·PL/8. Deflection at x = aL (a ≤ 0.5): δ = (PL³/EI)[a(3 − 4a²)/48 − r·a(1 − a)/16].`; },
    keys: [{ key: 'r1', label: 'Fixity factor r', unit: '—' }, { key: 'M1', label: 'End moment M', unit: 'N·m' }, { key: 'dm1', label: 'Midspan deflection δ<sub>L/2</sub>', unit: 'mm' }, { key: 'dq1', label: 'Quarter-span deflection δ<sub>L/4</sub>', unit: 'mm' }],
    answers: p => { const s = p.s1, EI = s.E * 1e9 * inertia(s.h) * 1e-12, kap = s.k * s.L / (2 * EI), r = kap / (1 + kap); return { r1: r, M1: r * s.P * s.L / 8, dm1: 1000 * defl(s.L, EI, s.P, r, 0.5), dq1: 1000 * defl(s.L, EI, s.P, r, 0.25) }; },
    solution: p => { const s = p.s1, a = sh1.answers(p), EI = s.E * 1e9 * inertia(s.h) * 1e-12; return `<p>I = bh³/12 = ${C.fmt(inertia(s.h), 5)} mm⁴, EI = ${C.fmt(EI, 5)} N·m². κ = kL/(2EI) = ${C.fmt(s.k * s.L / (2 * EI), 4)}, so r = <b>${C.fmt(a.r1, 4)}</b> (0 = pinned, 1 = fixed). M = r·PL/8 = <b>${C.fmt(a.M1, 5)} N·m</b>. δ<sub>L/2</sub> = (PL³/48EI)(1 − 0.75r) = <b>${C.fmt(a.dm1, 5)} mm</b>; δ<sub>L/4</sub> = (PL³/768EI)(11 − 9r) = <b>${C.fmt(a.dq1, 5)} mm</b>. Fixity lowers the deflection and flattens the shape: δ<sub>L/4</sub>/δ<sub>L/2</sub> falls from 0.6875 (pinned) to 0.5 (fixed).</p>`; }
  };
  const inv2 = p => { const s = p.s2, t = invert([s.L, inertia(s.h), s.P, 0.25, s.dq, s.dm]); return { r2: t.r, E2: t.E, k2: kFromR(t.E, inertia(s.h), s.L, t.r) / 1000 }; };
  const sh2 = {
    id: 'inverse', title: 'Identifying E and fixity from two gauges', short: 'Inverse beam analysis',
    lead: p => { const s = p.s2; return `An unknown ${s.L} m beam (${B} × ${s.h} mm) is proof-loaded with P = ${s.P} N at midspan. Ideal dial gauges read δ<sub>L/4</sub> = ${s.dq} mm and δ<sub>L/2</sub> = ${s.dm} mm. The ratio ρ = δ<sub>L/4</sub>/δ<sub>L/2</sub> = (11 − 9r)/(16 − 12r) depends only on the fixity; then δ<sub>L/2</sub> = (PL³/48EI)(1 − 0.75r) gives EI. Identify r, E and the support stiffness k = 2EI·r/(L(1 − r)).`; },
    keys: [{ key: 'r2', label: 'Fixity factor r', unit: '—' }, { key: 'E2', label: 'Young\'s modulus E', unit: 'GPa' }, { key: 'k2', label: 'Support rotational stiffness k', unit: 'kN·m/rad' }],
    answers: inv2,
    solution: p => { const s = p.s2, a = inv2(p), rho = s.dq / s.dm; return `<p>ρ = ${s.dq}/${s.dm} = ${C.fmt(rho, 5)}; solving ρ(16 − 12r) = 11 − 9r gives r = (11 − 16ρ)/(9 − 12ρ) = <b>${C.fmt(a.r2, 4)}</b>. EI = PL³(1 − 0.75r)/(48δ<sub>L/2</sub>), E = EI/I = <b>${C.fmt(a.E2, 5)} GPa</b>. k = 2EI·r/(L(1 − r)) = <b>${C.fmt(a.k2, 5)} kN·m/rad</b>. Two gauges are enough because the shape gives the fixity and the size gives the stiffness.</p>`; }
  };
  const sh3a = p => { const s = p.s3, I = inertia(s.h) * 1e-12, ds = s.P / 2 / s.kv, En = s.P * s.L ** 3 / (48 * I * s.dm / 1000) / 1e9, Ec = s.P * s.L ** 3 / (48 * I * (s.dm - ds) / 1000) / 1e9; return { ds3: ds, En3: En, Ec3: Ec }; };
  const sh3 = {
    id: 'bearings', title: 'Bearing settlement and the identified modulus', short: 'Support settlement correction',
    lead: p => { const s = p.s3; return `A simply supported ${s.L} m beam (${B} × ${s.h} mm, pinned ends) sits on elastomeric bearing pads of vertical stiffness k<sub>v</sub> = ${s.kv} N/mm each. Under P = ${s.P} N at midspan the dial gauge, referenced to the laboratory floor, reads δ = ${s.dm} mm. Each pad compresses by Δ = (P/2)/k<sub>v</sub> and the whole beam moves down with it.`; },
    keys: [{ key: 'ds3', label: 'Bearing compression Δ', unit: 'mm' }, { key: 'En3', label: 'E ignoring the bearings, from δ = PL³/(48EI)', unit: 'GPa' }, { key: 'Ec3', label: 'E using the corrected deflection δ − Δ', unit: 'GPa' }],
    answers: sh3a,
    solution: p => { const a = sh3a(p); return `<p>Δ = (P/2)/k<sub>v</sub> = <b>${C.fmt(a.ds3, 4)} mm</b>. Ignoring it, E = PL³/(48Iδ) = <b>${C.fmt(a.En3, 5)} GPa</b>; with δ − Δ, E = <b>${C.fmt(a.Ec3, 5)} GPa</b>. Support movement makes a beam look softer than it is — real test rigs have bearings and gauges that are never perfect, and nobody gives you their exact values.</p>`; }
  };

  /* ---------- drawings ---------- */
  function beamCanvas(ctx, W, x0, y0, len, shapes, gauges, labels) {
    const ink = '#0d2b55'; ctx.lineWidth = 1.6; ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.font = '11.5px IBM Plex Mono, monospace';
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#c9d3e1'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + len, y0); ctx.stroke(); ctx.setLineDash([]);
    shapes.forEach(sh => { ctx.strokeStyle = sh.color; ctx.lineWidth = sh.w || 3; if (sh.dash) ctx.setLineDash(sh.dash); ctx.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60; ctx[i ? 'lineTo' : 'moveTo'](x0 + t * len, y0 + sh.f(t)); } ctx.stroke(); ctx.setLineDash([]); });
    ctx.strokeStyle = ink; ctx.lineWidth = 1.4;
    [x0, x0 + len].forEach(x => { ctx.beginPath(); ctx.moveTo(x - 12, y0 + 30); ctx.lineTo(x, y0 + 8); ctx.lineTo(x + 12, y0 + 30); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y0, 9, -Math.PI * 0.9, Math.PI * 0.6); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(x0 + len / 2, y0 - 70); ctx.lineTo(x0 + len / 2, y0 - 12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x0 + len / 2 - 6, y0 - 22); ctx.lineTo(x0 + len / 2, y0 - 10); ctx.lineTo(x0 + len / 2 + 6, y0 - 22); ctx.fill();
    (gauges || []).forEach(g => { const x = x0 + g.t * len; ctx.strokeStyle = '#0b6bd3'; ctx.strokeRect(x - 10, y0 + 70, 20, 16); ctx.beginPath(); ctx.moveTo(x, y0 + 70); ctx.lineTo(x, y0 + 12); ctx.stroke(); ctx.fillStyle = '#0b6bd3'; ctx.fillText(g.txt, x - 30, y0 + 102); });
    ctx.fillStyle = ink; (labels || []).forEach(l => ctx.fillText(l.txt, l.x, l.y));
  }
  function sketchSVG(col, acc) {
    return `<g fill="none" stroke="${col}" stroke-width="1.5"><path d="M40 180 Q200 240 360 180" stroke="${acc}" stroke-width="4"/><path d="M40 180 H360" stroke-dasharray="5 5"/>
      <path d="M28 210 L40 186 L52 210 Z M348 210 L360 186 L372 210 Z"/><path d="M30 176 a12 12 0 0 1 20 0 M350 176 a12 12 0 0 1 20 0"/><path d="M200 90 V196"/><path d="M193 184 L200 198 L207 184"/>
      <rect x="140" y="250" width="22" height="18"/><path d="M151 250 V214"/><rect x="189" y="250" width="22" height="18"/><path d="M200 250 V222"/></g>
      <g font-family="IBM Plex Mono,monospace" font-size="12" fill="${col}"><text x="208" y="100">P</text><text x="110" y="290">dial gauges</text><text x="30" y="160">E ?  r ?</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">A beam that has already been built hides two properties: its Young's modulus E (what is it really made of?) and how firmly its supports restrain rotation — the fixity factor r, from 0 (pinned) to 1 (fixed). A proof load at midspan and two dial-gauge readings are enough to identify both, first with beam theory and then with a model you train in this page. The laboratory bench is a finite-element model of the beam on its real bearing pads.</p>
      <div class="grid2"><div><svg viewBox="0 0 400 300" style="width:100%">${sketchSVG('#0d2b55', '#1f5fa8')}</svg></div>
      <div><table class="spec"><tr><th>ITEM</th><th>DETAIL</th></tr><tr><td>Beams</td><td>L 1.5–2.5 m, section ${B} mm × (${HS.join(', ')}) mm</td></tr><tr><td>Unknowns</td><td>E ${ER[0]}–${ER[1]} GPa, fixity r 0.05–0.95</td></tr>
      <tr><td>Proof load</td><td>midspan, 25–100 % of the rated load (allowable stress ${SIGMA / 1e6} MPa)</td></tr><tr><td>Dial gauges</td><td>midspan + one of L/6, L/4, L/3; 0.01 mm resolution, a few µm of scatter</td></tr>
      <tr><td>Features (inputs)</td><td class="mono">L, I, P, a, δ_a, δ_L/2</td></tr><tr><td>Targets (answers)</td><td class="mono">E, r</td></tr></table></div></div>`;
  }

  /* ---------- bench for the shared lab ---------- */
  function bench(el, ctx) {
    const { p, id, noise } = ctx, S = { k: 0, row: null };
    const practice = k => { const R = C.rng(`AIENG|str|practice|${id}|${k}`); return { L: C.roundTo(R.uniform(1.6, 2.4), 0.1), h: R.pick(HS), E: R.pick([70, 105, 115, 200, 210]), r: C.roundTo(R.uniform(0.1, 0.9), 0.05) }; };
    el.innerHTML = `<div class="grid2"><div><canvas id="bc" style="width:100%"></canvas></div><div>
      <div class="row"><label class="small">Practice beam <select class="btn" id="pb">${[0, 1, 2, 3, 4, 5].map(k => { const b = practice(k); return `<option value="${k}">#${k + 1} · L ${b.L} m · h ${b.h} mm · E ${b.E} GPa · r ${b.r}</option>`; }).join('')}</select></label></div>
      <div class="row"><label class="small">Proof load <select class="btn" id="lv">${LEVELS.map(v => `<option value="${v}" ${v === 0.5 ? 'selected' : ''}>${v * 100} % of rated</option>`).join('')}</select></label>
      <label class="small">Second gauge at <select class="btn" id="ga">${GAUGES.map(v => `<option value="${v}" ${v === 0.25 ? 'selected' : ''}>${aLabel(v)}</option>`).join('')}</select></label></div>
      <div class="row"><button class="btn" id="ld">▶ APPLY LOAD AND READ GAUGES</button></div><div id="bmsg" class="small"></div>
      <div class="row"><button class="btn primary" id="add" disabled>＋ ADD ROW TO DATASET</button></div>
      <p class="small muted">Features (inputs, blue) are what you know or measure; targets (answers, gold) are known only for practice beams.</p></div></div>`;
    const $ = q => el.querySelector(q);
    let anim = null;
    function draw(phase) {
      const cv = $('#bc'), dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 420, H = 240; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const b = practice(S.k), rw = S.row, lv = Number($('#lv').value), a = Number($('#ga').value), P = Math.round(lv * rated(b.L, b.h) / 10) * 10, f = shapeOf({ ...b, P }, p.bench.kv), mx = f(b.L / 2) || 1, amp = 55 * (phase ?? 1);
      beamCanvas(g, W, 40, 95, W - 80, [{ f: t => amp * f(t * b.L) / mx, color: '#a8843a' }], rw ? [{ t: a, txt: `${rw[4]} mm` }, { t: 0.5, txt: `${rw[5]} mm` }] : [{ t: a, txt: '' }, { t: 0.5, txt: '' }],
        [{ txt: `beam #${S.k + 1}: L = ${b.L} m, ${B}×${b.h} mm`, x: 40, y: 18 }, { txt: `P = ${P} N`, x: W / 2 + 10, y: 34 }]);
    }
    function msg() {
      const r = S.row; $('#bmsg').innerHTML = r ? `P = ${r[2]} N · δ<sub>${aLabel(r[3])}</sub> = ${r[4]} mm · δ<sub>L/2</sub> = ${r[5]} mm` : ''; $('#add').disabled = !r;
    }
    const reset = () => { S.row = null; msg(); draw(0); };
    $('#pb').onchange = e => { S.k = +e.target.value; reset(); }; $('#lv').onchange = reset; $('#ga').onchange = reset;
    $('#ld').onclick = () => {
      const b = practice(S.k), lv = Number($('#lv').value), a = Number($('#ga').value), R = C.rng(`AIENG|str|bench|${id}|${S.k}|${lv}|${a}`);
      S.row = test(p, b, lv, a, R, noise); const t0 = performance.now(); if (anim) cancelAnimationFrame(anim);
      const step = () => { const e = Math.min(1, (performance.now() - t0) / 900); draw(e); if (e < 1) anim = requestAnimationFrame(step); else { msg(); draw(1); } };
      anim = requestAnimationFrame(step); $('#add').disabled = true;
    };
    $('#add').onclick = () => { const r = S.row; S.row = null; msg(); ctx.addRow([...r, S.k + 1]); };
    draw(0);
  }
  const SPEC = {
    toolId: 'str-beam-identification', nIn: 6, nHidden: NHID, minManual: MIN_MANUAL, refName: 'Beam-theory inversion', benchTitle: 'Bench — practice beams (finite-element test rig)',
    targets: [{ key: 'E', label: 'E estimation', unit: 'GPa', range: [50, 230] }, { key: 'r', label: 'Fixity estimation', unit: '—', range: [0, 1] }],
    features: FEATS,
    cols: [{ h: 'L [m]', v: r => r[0], t: 'f' }, { h: 'I [mm⁴]', v: r => r[1], t: 'f' }, { h: 'P [N]', v: r => r[2], t: 'f' }, { h: 'a = x/L', v: r => r[3], t: 'f' }, { h: 'δa [mm]', v: r => r[4], t: 'f' }, { h: 'δL/2 [mm]', v: r => r[5], t: 'f' }, { h: 'E [GPa]', v: r => r[6], t: 'g' }, { h: 'r [—]', v: r => r[7], t: 'g' }],
    csvHeader: ['L_m', 'I_mm4', 'P_N', 'a_gauge', 'd_a_mm', 'd_mid_mm', 'E_GPa', 'r_fixity'], manualTag: r => 'beam#' + (r[8] || '?'),
    genRows, hiddenSet, reference: x => { const t = invert(x); return [isFinite(t.E) ? t.E : 0, isFinite(t.r) ? t.r : 0]; },
    intro: 'Everything in this stage runs in your browser. <b>1</b> proof-load practice beams whose E and fixity are known, <b>2</b> build a dataset (each row = one beam, one load, two gauge readings), <b>3</b> train and compare regression models against the beam-theory inversion, <b>4</b> submit your best model.',
    genNote: `Generated rows come from random beams (L 1.5–2.5 m, E ${ER[0]}–${ER[1]} GPa, fixity 0.05–0.95) tested on the same finite-element rig, with a random proof load (25–100 % of rated) and second-gauge position — exactly like your manual rows.`,
    bench
  };

  /* ---------- challenge ---------- */
  function run(p, s, mode) {
    const std = mode === 'conventional', lv = std ? STD.level : Number(s.level ?? STD.level), a = std ? STD.a : Number(s.gauge ?? STD.a), noise = (s.noise ?? 1) / 100, n = s.beams || 100;
    const Rb = C.rng(`AIENG|str|beams|${p.seed}`), beams = Array.from({ length: n }, () => beamSample(Rb));
    const res = beams.map((b, i) => {
      const R = C.rng(`AIENG|str|chmeas|${p.seed}|${i}|${lv}|${a}`), x = test(p, b, lv, a, R, noise).slice(0, 6);
      const est = mode === 'reference' ? [b.E, b.r] : std ? (t => [t.E, t.r])(invert(x)) : mode(x);
      const eE = isFinite(est[0]) ? Math.min(1, Math.abs(est[0] - b.E) / b.E) : 1, er = isFinite(est[1]) ? Math.min(1, Math.abs(est[1] - b.r)) : 1;
      return { b, x, est, eE, er };
    }).sort((u, v) => u.b.E - v.b.E);
    const tr = { t: [], Et: [], Ee: [], rt: [], re: [], e: [], x: [], h: [] };
    res.forEach((q, i) => { tr.t.push(i + 1); tr.Et.push(q.b.E); tr.Ee.push(isFinite(q.est[0]) ? q.est[0] : 0); tr.rt.push(q.b.r); tr.re.push(isFinite(q.est[1]) ? Math.max(-1, Math.min(2, q.est[1])) : 0); tr.e.push(50 * (q.eE + q.er)); tr.x.push(q.x); tr.h.push(q.b.h); });
    const mean = k => 100 * res.reduce((u, q) => u + q[k], 0) / n, eE = mean('eE'), er = mean('er');
    return { trace: tr, cost: (eE + er) / 2, metrics: { err: (eE + er) / 2, errE: eE, errR: er, within: 100 * res.filter(q => q.eE < 0.05 && q.er < 0.05).length / n } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const x = tr.x[i], L = x[0], h = tr.h[i], P = x[2], ink = '#0d2b55';
    const ft = shapeOf({ L, h, E: tr.Et[i], r: tr.rt[i], P }, p.bench.kv), Ee = Math.max(1, tr.Ee[i]), re = Math.max(0, Math.min(0.999, tr.re[i])), fe2 = shapeOf({ L, h, E: Ee, r: re, P }, 1e15), mx = Math.max(ft(L / 2), fe2(L / 2)) || 1;
    beamCanvas(ctx, W, 40, 92, Math.min(W - 360, 520), [{ f: t => 60 * ft(t * L) / mx, color: '#0d2b55', w: 3 }, { f: t => 60 * fe2(t * L) / mx, color: '#a8843a', w: 2.5, dash: [6, 4] }],
      [{ t: x[3], txt: `${x[4]} mm` }, { t: 0.5, txt: `${x[5]} mm` }], [{ txt: `beam ${tr.t[i]} / ${tr.t.length} · L ${L} m · P ${P} N`, x: 40, y: 18 }]);
    const x1 = Math.min(W - 300, 600); ctx.font = '12px IBM Plex Mono, monospace'; ctx.fillStyle = ink;
    ctx.fillText('— measured beam (FEA, real bearings)', x1, 40); ctx.fillStyle = '#a8843a'; ctx.fillText('- - FEA of the identified beam', x1, 58);
    ctx.font = '600 13px IBM Plex Mono, monospace'; ctx.fillStyle = ink; ctx.fillText(`estimate: E ${tr.Ee[i].toFixed(1)} GPa · r ${tr.re[i].toFixed(2)}`, x1, 96);
    ctx.fillStyle = '#0f7a55'; ctx.fillText(`true:     E ${tr.Et[i].toFixed(1)} GPa · r ${tr.rt[i].toFixed(2)}`, x1, 118);
    ctx.fillStyle = tr.e[i] < 5 ? '#0f7a55' : '#b8322a'; ctx.fillText(`error ${tr.e[i].toFixed(1)} %`, x1, 142);
  }

  root.TOOL = {
    id: 'str-beam-identification', surveyTopic: 'beam deflection analysis and support conditions', courseLine: 'STRUCTURAL ANALYSIS', title: 'Structural Behaviour Reverse-Engineering Challenge', subtitle: 'Identifying stiffness and support fixity of beams from their measured deflections',
    dept: 'FACULTY OF ENGINEERING · DEPARTMENT OF CIVIL AND ENVIRONMENTAL ENGINEERING', assessment: 'Structural Analysis Technical Assessment',
    cover1: 'covering partially fixed beams, inverse beam analysis, support settlement,', cover2: 'and machine-learning models trained in the browser to identify hidden structural properties.',
    sketchLabel: 'PROOF-LOAD TEST RIG', sketchSVG, params, systemHTML, sheets: [sh1, sh2, sh3],
    weights: { ml: 25, sim: 25 },
    ml: {
      title: 'Identifying beams with data', task: 'regression', mode: 'browser', defaultN: 1000, threshold: 0.96, stageDesc: 'Bench · dataset · training',
      toolText: 'Trained in the browser (AI-for-Engineering ML library): linear, polynomial, k-NN, decision tree, random forest; 80/20 split',
      predictors: SPEC.csvHeader.slice(0, 6).map(n => ({ name: n, unit: '', desc: '' })), response: { name: 'E_GPa,r_fixity', unit: 'GPa, —', desc: "Young's modulus and fixity factor" },
      explainHTML: () => 'Each dataset row is one beam proof-loaded once: six known or measured features and two targets (E, fixity r). The student ran bench tests, generated more examples, trained and compared regression models against the beam-theory inversion, and submitted one model, validated on 500 hidden beams.',
      dataset: (p, id, N) => genRows(p, id, Math.min(N, 3000), 0.01),
      renderLab: (el, api) => root.Lab.render(el, api, SPEC), buildModel: (j, p, id) => root.Lab.buildModel(SPEC, j, p, id), validate: (m, p, id) => root.Lab.validate(SPEC, m, p, id), reportHTML: (p, rec) => root.Lab.reportHTML(SPEC, rec)
    },
    challenge: {
      title: 'Proof-load survey: 100 installed beams', short: 'Beam survey', convLabel: 'Beam theory, standard test (50 % load, gauge at L/4)', refLabel: 'True values', indexLabel: 'Identification Index', costLabel: 'mean identification error [%]', xlabel: 'beam (sorted by true E)',
      settings: [{ key: 'noise', label: 'Gauge noise (1σ)', unit: 'µm', default: 5, min: 0, max: 20, step: 1 }, { key: 'beams', label: 'Beams in the survey', unit: '', default: 100, min: 20, max: 300, step: 10 }],
      inputs: [{ key: 'level', label: 'Proof load', options: LEVELS.map(v => ({ value: v, label: `${v * 100} % of rated` })), default: 0.5 }, { key: 'gauge', label: 'Second gauge at', options: GAUGES.map(v => ({ value: v, label: aLabel(v) })), default: 0.25 }],
      inputsNote: (p, s) => Number(s.level) < 0.5 ? '<div class="msg warn small">A light proof load gives small deflections: the 0.01 mm gauge resolution and noise weigh more.</div>' : '',
      describe: (p, s) => `${s.beams || 100} installed beams of unknown material and support fixity are proof-loaded at midspan and read with two dial gauges. The rig's bearing pads compress a little and the gauges have a small calibration error that you are not told. <b>Conventional</b>: the standard test (50 % of rated load, gauges at L/4 and L/2) and the beam-theory inversion with rigid supports. <b>ML</b>: your submitted model, with the proof load and second-gauge position <i>you</i> choose below (now ${Number(s.level ?? 0.5) * 100} %, ${aLabel(Number(s.gauge ?? 0.25))}). True values are revealed after the run; the score is the mean of the relative E error and the fixity error (in % points).`,
      run, draw, sceneHeight: 230, animSeconds: 8, minIndex: 40,
      metrics: [{ key: 'err', label: 'Mean error', unit: '%', d: 4 }, { key: 'errE', label: 'E error', unit: '%', d: 4 }, { key: 'errR', label: 'Fixity error', unit: '% pts', d: 4 }, { key: 'within', label: 'Beams within 5 %', unit: '%', d: 3 }],
      plots: [{ title: 'E [GPa] — true vs identified', series: [{ key: 'Et', label: 'true E', color: '#0d2b55' }, { key: 'Ee', label: 'identified E', color: '#a8843a', dash: [4, 3] }] },
        { title: 'error per beam [%]', series: [{ key: 'e', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { fe, defl, invert, genRows, hiddenSet, SPEC, shapeOf, rated }
  };
})(typeof window !== 'undefined' ? window : globalThis);
