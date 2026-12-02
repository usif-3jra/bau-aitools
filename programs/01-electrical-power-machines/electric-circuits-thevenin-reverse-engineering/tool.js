/* POWE211 / POWE212 Electric Circuits — Circuit Reverse-Engineering Challenge (AI for Engineering, v1.1, Y. Ajra)
   Sheet 1: students find the Thevenin/Norton equivalent of their practice circuit by circuit analysis.
   The same circuit is then sealed in a box. On the bench students vary the load, measure (I, V) and let the tool
   complete the dataset; a regression model learns the terminal behaviour V(I), and Vth and Rth are read from it:
   Vth = voltage the model predicts with no current; Rth = how fast that voltage falls as current rises.
   Challenge: the student's model type is re-trained on the readings of each new sealed circuit and must beat the
   two-point formula, which uses only two of the readings. Everything runs in the browser; no MATLAB. */
(function (root) {
  'use strict';
  const C = root.Common;
  const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
  const LOADS = [...[100, 1000].flatMap(d => E12.map(m => Math.round(m * d))), 10000];
  const RL_MIN = 100, RL_MAX = 10000, NHID = 300, MIN_MANUAL = 3, KPTS = 40;
  const ohm = r => Math.abs(r) >= 1000 ? +(r / 1000).toFixed(2) + ' kΩ' : Math.round(r) + ' Ω';
  const sig3 = x => C.sig(x, 3);

  /* ---------- per-student circuit (sheet 1) ---------- */
  function params(id) {
    const R = C.rng('AIENG|cir|' + id), pick = a => R.pick(a), kE = (lo, hi) => LOADS.filter(v => v >= lo && v <= hi);
    const p = { Vs: pick([9, 10, 12, 15, 18, 24]), R1: pick(kE(1000, 4700)), R2: pick(kE(2200, 10000)), R3: pick(kE(100, 2200)) };
    p.seed = Math.floor(R() * 1e9);
    return p;
  }
  const thev = p => { const par = p.R1 * p.R2 / (p.R1 + p.R2); return { Vth: p.Vs * p.R2 / (p.R1 + p.R2), Rth: par + p.R3 }; };

  /* ---------- measurements: ideal meters, 3-digit displays, small reading noise ---------- */
  function measure(net, RL, R, noise) {
    const I = net.Vth / (net.Rth + RL), V = I * RL;
    return { I: sig3(I * (1 + noise * R.normal())), V: sig3(V * (1 + noise * R.normal())) };
  }
  const logRL = u => Math.round(RL_MIN * Math.pow(RL_MAX / RL_MIN, u));
  const rowOf = (net, RL, R, noise) => { const m = measure(net, RL, R, noise); return [RL, m.I, m.V]; };   // [RL Ω, I A, V V]
  function genRows(p, id, n, noise) { const net = thev(p), out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|cir|gen|${id}|${i}`); out.push(rowOf(net, logRL(R()), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const net = thev(p), out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|cir|hidden|${id}|${i}`); out.push(rowOf(net, logRL(R()), R, noise)); } return out; }
  // Thevenin values read from any model f(row) -> [V]: Vth = f(I = 0); Rth = (Vth − f(Imax)) / Imax over the measured range
  function thevFromModel(f, rows) {
    const Imax = Math.max(...rows.map(r => r[1])), v0 = f([0, 0])[0], v1 = f([0, Imax])[0];
    return [v0, Imax > 0 ? (v0 - v1) / Imax : NaN];
  }
  function twoPoint(rows) { // textbook two-point formula with the lightest and heaviest load readings
    const a = rows.reduce((u, r) => r[0] < u[0] ? r : u), b = rows.reduce((u, r) => r[0] > u[0] ? r : u), d = a[1] - b[1];
    if (!d) return [NaN, NaN]; const Rth = (b[2] - a[2]) / d; return [b[2] + b[1] * Rth, Rth];
  }
  const relErr = (e, t) => isFinite(e) ? Math.min(1, Math.abs(e - t) / Math.abs(t)) : 1;

  /* ---------- sheet ---------- */
  const sh1 = {
    id: 'thevenin', title: 'Thevenin equivalent of the practice circuit', short: 'Vth, Rth, IN, Pmax',
    lead: p => `Your practice circuit (drawn on sheet 01) contains V<sub>s</sub> = ${p.Vs} V, R<sub>1</sub> = ${ohm(p.R1)}, R<sub>2</sub> = ${ohm(p.R2)} and R<sub>3</sub> = ${ohm(p.R3)}. Find its Thevenin and Norton equivalents seen from terminals a–b, and the maximum power it can deliver to a load.`,
    keys: [{ key: 'Vth', label: 'Thevenin voltage V<sub>th</sub>', unit: 'V' }, { key: 'Rth', label: 'Thevenin resistance R<sub>th</sub>', unit: 'Ω' }, { key: 'IN', label: 'Norton current I<sub>N</sub>', unit: 'mA' }, { key: 'Pmax', label: 'Maximum power to a load P<sub>max</sub>', unit: 'mW' }],
    answers: p => { const t = thev(p); return { Vth: t.Vth, Rth: t.Rth, IN: 1000 * t.Vth / t.Rth, Pmax: 1000 * t.Vth * t.Vth / (4 * t.Rth) }; },
    solution: p => { const t = thev(p); return `<p>Open circuit: no current in R<sub>3</sub>, so V<sub>th</sub> = V<sub>s</sub>·R<sub>2</sub>/(R<sub>1</sub>+R<sub>2</sub>) = <b>${C.fmt(t.Vth, 5)} V</b>. Source killed: R<sub>th</sub> = R<sub>1</sub>∥R<sub>2</sub> + R<sub>3</sub> = <b>${C.fmt(t.Rth, 5)} Ω</b>. I<sub>N</sub> = V<sub>th</sub>/R<sub>th</sub> = <b>${C.fmt(1000 * t.Vth / t.Rth, 5)} mA</b>. Maximum power when R<sub>L</sub> = R<sub>th</sub>: P<sub>max</sub> = V<sub>th</sub>²/(4R<sub>th</sub>) = <b>${C.fmt(1000 * t.Vth * t.Vth / (4 * t.Rth), 5)} mW</b>.</p>`; }
  };

  /* ---------- drawings ---------- */
  function practiceSVG(p) {
    const k = '#0d2b55', a = '#1f5fa8', res = (x, y, v) => v ? `<path d="M${x} ${y} h8 l4 -7 l8 14 l8 -14 l8 14 l8 -14 l4 7 h8" fill="none" stroke="${k}" stroke-width="1.6"/>` : `<path d="M${x} ${y} v8 l-7 4 l14 8 l-14 8 l14 8 l-14 8 l7 4 v8" fill="none" stroke="${k}" stroke-width="1.6"/>`;
    return `<svg viewBox="0 0 430 220" style="width:100%"><g stroke="${k}" stroke-width="1.6" fill="none">
      <path d="M40 60 h30"/>${res(70, 60, 1)}<path d="M126 60 h64"/>${res(190, 60, 1)}<path d="M246 60 h84"/><path d="M160 60 v40"/>${res(160, 100, 0)}<path d="M160 156 v24"/>
      <path d="M40 60 v40"/><circle cx="40" cy="120" r="18"/><path d="M40 138 v42 h290"/><text x="34" y="116" stroke="none" fill="${k}" font-size="13">+</text><text x="35" y="132" stroke="none" fill="${k}" font-size="13">−</text>
      <circle cx="334" cy="60" r="4" fill="#fff"/><circle cx="334" cy="180" r="4" fill="#fff"/></g>
      <g font-family="IBM Plex Mono,monospace" font-size="11.5" fill="${k}"><text x="4" y="124">V<tspan font-size="9">s</tspan></text><text x="78" y="44">R1 = ${ohm(p.R1)}</text><text x="196" y="44">R3 = ${ohm(p.R3)}</text>
      <text x="176" y="132">R2 = ${ohm(p.R2)}</text><text x="4" y="210">Vs = ${p.Vs} V</text><text x="344" y="64">a</text><text x="344" y="184">b</text></g>
      <path d="M370 70 v100" stroke="${a}" stroke-dasharray="4 4"/><text x="376" y="124" font-family="IBM Plex Mono,monospace" font-size="11" fill="${a}">load</text></svg>`;
  }

  function sketchSVG(col) { // sealed box, ammeter in series, RL across the terminals, voltmeter across RL (all on the same two rails)
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><rect x="20" y="110" width="140" height="160" rx="8"/>
      <path d="M160 140 H182 M218 140 H370 V172 M370 208 V240 H160 M290 140 V160 M290 220 V240"/><circle cx="200" cy="140" r="18"/><circle cx="370" cy="190" r="18"/>
      <path d="M290 160 l-10 5 l20 10 l-20 10 l20 10 l-20 10 l20 10 l-10 5"/></g>
      <g fill="${col}"><circle cx="290" cy="140" r="3.5"/><circle cx="290" cy="240" r="3.5"/><circle cx="160" cy="140" r="3"/><circle cx="160" cy="240" r="3"/></g>
      <g font-family="IBM Plex Mono,monospace" fill="${col}" text-anchor="middle"><text x="90" y="196" font-size="18">? ? ?</text><text x="200" y="145" font-size="14">A</text><text x="370" y="195" font-size="14">V</text>
      <text x="90" y="296" font-size="13">sealed network</text><text x="262" y="195" font-size="14">R<tspan font-size="10" dy="3">L</tspan></text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">On sheet 1 you find the Thevenin equivalent of your practice circuit by circuit analysis. Then the same circuit is sealed in a box: you can only connect a load and read the meters. A model you train in this page learns how the terminal voltage changes with the load current, and you read V<sub>th</sub> and R<sub>th</sub> back from it — without opening the box.</p>
      <div class="grid2"><div><h3>Your practice circuit</h3>${practiceSVG(p)}</div>
      <div><h3>The test bench</h3><table class="spec"><tr><th>ITEM</th><th>DETAIL</th></tr><tr><td>Load resistor R<sub>L</sub></td><td>adjustable, ${ohm(RL_MIN)} … ${ohm(RL_MAX)}</td></tr>
      <tr><td>Ammeter / voltmeter</td><td>ideal, 3-digit displays (small reading noise)</td></tr><tr><td>Each measurement</td><td class="mono">R<sub>L</sub>, I, V</td></tr>
      <tr><td>Model input → output</td><td class="mono">load current I → terminal voltage V</td></tr><tr><td>Read from the model</td><td class="mono">V<sub>th</sub> (V at I = 0), R<sub>th</sub> (voltage drop per ampere)</td></tr></table></div></div>`;
  }
  function vicurve(cv, rows, f, net, o = {}) { // V–I plot: measured points, model curve, true Thevenin line
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 420, H = o.h || 230; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const Imax = Math.max(...rows.map(r => r[1]), 1e-9) * 1.15, Vmax = Math.max(net ? net.Vth : 0, ...rows.map(r => r[2]), f ? f([0, 0])[0] : 0) * 1.1 || 1, P = { l: 48, r: 12, t: 16, b: 32 }, w = W - P.l - P.r, h = H - P.t - P.b;
    const X = i => P.l + i / Imax * w, Y = v => P.t + h - v / Vmax * h;
    g.strokeStyle = '#c9d3e1'; g.fillStyle = '#556'; g.font = '10.5px IBM Plex Mono, monospace';
    for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(P.l, Y(Vmax * k / 4)); g.lineTo(P.l + w, Y(Vmax * k / 4)); g.stroke(); g.fillText((Vmax * k / 4).toFixed(1), 6, Y(Vmax * k / 4) + 3); g.fillText((1000 * Imax * k / 4).toFixed(2), X(Imax * k / 4) - 10, P.t + h + 14); }
    g.fillText('I [mA] →', P.l + w - 60, P.t + h + 28); g.fillText('V [V]', 6, 10);
    if (net) { g.strokeStyle = '#0f7a55'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(0), Y(net.Vth)); g.lineTo(X(Imax), Y(net.Vth - net.Rth * Imax)); g.stroke(); g.setLineDash([]); }
    g.fillStyle = 'rgba(11,107,211,.55)'; rows.forEach(r => { g.beginPath(); g.arc(X(r[1]), Y(r[2]), 2.6, 0, 7); g.fill(); });
    if (f) { g.strokeStyle = '#a8843a'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 60; k++) { const i = Imax * k / 60, v = f([0, i])[0]; g[k ? 'lineTo' : 'moveTo'](X(i), Y(Math.max(-Vmax, Math.min(2 * Vmax, v)))); } g.stroke(); g.lineWidth = 1; }
  }

  /* ---------- bench for the shared lab: one sealed circuit, load slider ---------- */
  function bench(el, ctx) {
    const { p, id, noise } = ctx, net = thev(p), S = { k: 0, row: null, n: 0 };
    el.innerHTML = `<div class="grid2"><div><canvas id="bc" style="width:100%"></canvas></div><div>
      <p class="small">The box holds your practice circuit from sheet 1 (V<sub>s</sub> = ${p.Vs} V, R<sub>1</sub> = ${ohm(p.R1)}, R<sub>2</sub> = ${ohm(p.R2)}, R<sub>3</sub> = ${ohm(p.R3)}), now sealed. Set a load, run the test, add the reading. Take at least ${MIN_MANUAL} readings with clearly different loads.</p>
      <div class="row"><b class="small">R<sub>L</sub></b><input type="range" id="brl" min="0" max="1000" value="500" style="width:220px"><b class="mono" id="brlv"></b><button class="btn" id="btest">▶ RUN TEST</button></div>
      <div id="bmsg" class="small"></div><div class="row"><button class="btn primary" id="badd" disabled>＋ ADD ROW TO DATASET</button></div>
      <p class="small muted">Blue = model input (current I), gold = what the model predicts (voltage V). R<sub>L</sub> is the setting you chose.</p></div></div>`;
    const $ = q => el.querySelector(q), RLnow = () => logRL(Number($('#brl').value) / 1000);
    let anim = null;
    function draw(phase) {
      const cv = $('#bc'), dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 420, H = 230; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const ink = '#0d2b55', yT = 60, yB = 180, xR = W - 120, xV = W - 50, rd = S.row;
      g.strokeStyle = ink; g.lineWidth = 1.6; g.fillStyle = ink; g.font = '13px IBM Plex Mono, monospace'; g.textAlign = 'center';
      g.strokeRect(20, 35, 130, 170); g.fillText('? ? ?', 85, 125); g.font = '11.5px IBM Plex Mono, monospace'; g.fillText('sealed circuit (sheet 1)', 85, 222);
      g.beginPath(); g.moveTo(150, yT); g.lineTo(xV, yT); g.lineTo(xV, 102); g.moveTo(xV, 138); g.lineTo(xV, yB); g.lineTo(150, yB); g.moveTo(xR, yT); g.lineTo(xR, 90); g.moveTo(xR, 150); g.lineTo(xR, yB); g.stroke();
      g.beginPath(); g.moveTo(xR, 90); [[-9, 95], [9, 105], [-9, 115], [9, 125], [-9, 135], [9, 145], [0, 150]].forEach(([dx, y]) => g.lineTo(xR + dx, y)); g.stroke();
      [[215, yT, 'A'], [xV, 120, 'V']].forEach(([x, y, t]) => { g.beginPath(); g.arc(x, y, 16, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); g.fillStyle = ink; g.font = '13px IBM Plex Mono, monospace'; g.fillText(t, x, y + 5); });
      g.beginPath(); g.arc(xR, yT, 3, 0, 7); g.arc(xR, yB, 3, 0, 7); g.fill();
      g.font = '12px IBM Plex Mono, monospace'; g.fillText('RL', xR - 42, 116); g.fillText(ohm(RLnow()), xR - 42, 134);
      if (phase !== undefined && phase < 1) { g.fillStyle = '#0b6bd3'; const L1 = xV - 150, L2 = yB - yT, per = 2 * L1 + 2 * L2; for (let q = 0; q < 12; q++) { const s = ((q / 12 + phase) % 1) * per; let x, y; if (s < L1) { x = 150 + s; y = yT; } else if (s < L1 + L2) { x = xV; y = yT + s - L1; } else if (s < 2 * L1 + L2) { x = xV - (s - L1 - L2); y = yB; } else { x = 150; y = yB - (s - 2 * L1 - L2); } if (!(x === xV && y > 102 && y < 138)) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } } }
      if (rd && (phase === undefined || phase >= 1)) { g.fillStyle = '#0f7a55'; g.font = '600 13px IBM Plex Mono, monospace'; g.fillText(`I = ${(rd[1] * 1000).toPrecision(3)} mA`, 215, 30); g.fillText(`V = ${rd[2]} V`, xV, yB + 24); }
      g.textAlign = 'start';
    }
    const show = () => { $('#brlv').textContent = ohm(RLnow()); };
    $('#brl').oninput = () => { show(); S.row = null; $('#bmsg').innerHTML = ''; $('#badd').disabled = true; draw(); };
    $('#btest').onclick = () => {
      const RL = RLnow(), R = C.rng(`AIENG|cir|bench|${id}|${RL}|${S.n++}`); S.row = rowOf(net, RL, R, noise); const t0 = performance.now(); if (anim) cancelAnimationFrame(anim); $('#badd').disabled = true;
      const step = () => { const e = Math.min(1, (performance.now() - t0) / 900); draw(e); if (e < 1) anim = requestAnimationFrame(step); else { $('#bmsg').innerHTML = `R<sub>L</sub> = ${ohm(S.row[0])} → I = ${(S.row[1] * 1000).toPrecision(3)} mA, V = ${S.row[2]} V`; $('#badd').disabled = false; } };
      anim = requestAnimationFrame(step);
    };
    $('#badd').onclick = () => { const r = S.row; S.row = null; $('#badd').disabled = true; $('#bmsg').innerHTML = '✔ added — move the slider and run the next test'; ctx.addRow(r); };
    show(); draw();
  }
  const SPEC = {
    toolId: 'cir-thevenin', nIn: 2, nHidden: NHID, minManual: MIN_MANUAL, benchTitle: 'Bench — your sealed circuit',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 'V', label: 'Terminal voltage V', unit: 'V', range: p => [0, thev(p).Vth * 1.05] }],
    features: { raw: { label: 'Load current I', short: 'I', f: x => [x[1]] } },
    cols: [{ h: 'R<sub>L</sub> [Ω]', v: r => r[0], t: '' }, { h: 'I [mA]', v: r => 1000 * r[1], t: 'f' }, { h: 'V [V]', v: r => r[2], t: 'g' }],
    csvHeader: ['RL_ohm', 'I_A', 'V_V'], spread: r => r[1],
    genRows, hiddenSet,
    references: [{ name: 'Correct sheet-1 Thevenin line', f: null }],
    derived: {
      title: 'Thevenin read from the model', bestText: 'closest V<sub>th</sub> and R<sub>th</sub> to the correct sheet-1 values', cols: ['V<sub>th</sub> [V]', 'R<sub>th</sub> [Ω]'],
      fn: (f, rows) => thevFromModel(f, rows), truth: p => { const t = thev(p); return [t.Vth, t.Rth]; },
      err: (d, p) => { const t = thev(p); return 50 * (relErr(d[0], t.Vth) + relErr(d[1], t.Rth)); },
      note: 'V<sub>th</sub> = voltage the model predicts at I = 0 (open circuit); R<sub>th</sub> = voltage drop per ampere across your measured range. Compare them with the correct sheet-1 values in the first row.'
    },
    intro: 'Everything in this stage runs in your browser. <b>1</b> vary the load on your sealed circuit and record at least three readings, <b>2</b> let the tool complete the dataset, <b>3</b> train the models — with all or fewer training rows — and compare their V<sub>th</sub> and R<sub>th</sub> with the correct sheet-1 values, <b>4</b> submit your best model.',
    genNote: `Generated rows are more readings of the same sealed circuit at random loads between ${ohm(RL_MIN)} and ${ohm(RL_MAX)} — exactly like yours.`,
    bench
  };
  SPEC.references[0].f = null; // set per student in renderLab (needs p)

  /* ---------- challenge ---------- */
  const grid = Array.from({ length: KPTS }, (_, k) => logRL(k / (KPTS - 1)));
  function readings(net, tag, noise) { return grid.map((RL, k) => rowOf(net, RL, C.rng(`${tag}|${k}`), noise)); }
  function modules(p, s) { const R = C.rng(`AIENG|cir|modules|${p.seed}`); return Array.from({ length: s.modules || 100 }, () => ({ Vth: R.uniform(2, 24), Rth: Math.exp(R.uniform(Math.log(50), Math.log(5000))) })); }
  function estimate(mode, rows, net) {
    if (mode === 'reference') return [net.Vth, net.Rth];
    if (mode === 'conventional') return twoPoint(rows);
    return thevFromModel(mode.refit(rows), rows);
  }
  function run(p, s, mode) {
    const noise = (s.noise ?? 1) / 100, res = modules(p, s).map((net, i) => { const rows = readings(net, `AIENG|cir|ch|${p.seed}|${i}`, noise), est = estimate(mode, rows, net); return { net, est, eV: relErr(est[0], net.Vth), eR: relErr(est[1], net.Rth) }; }).sort((a, b) => a.net.Rth - b.net.Rth);
    const n = res.length, tr = { t: [], Rt: [], Re: [], Vt: [], Ve: [], e: [] };
    res.forEach((r, i) => { tr.t.push(i + 1); tr.Rt.push(r.net.Rth); tr.Re.push(isFinite(r.est[1]) ? r.est[1] : 0); tr.Vt.push(r.net.Vth); tr.Ve.push(isFinite(r.est[0]) ? r.est[0] : 0); tr.e.push(50 * (r.eV + r.eR)); });
    const eV = 100 * res.reduce((u, r) => u + r.eV, 0) / n, eR = 100 * res.reduce((u, r) => u + r.eR, 0) / n;
    return { trace: tr, cost: (eV + eR) / 2, metrics: { err: (eV + eR) / 2, errV: eV, errR: eR, within: 100 * res.filter(r => r.eV < 0.02 && r.eR < 0.02).length / n } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const ink = '#0d2b55'; ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.fillStyle = ink; ctx.font = '12px IBM Plex Mono, monospace';
    ctx.strokeRect(20, 40, 120, 130); ctx.fillText(`module ${tr.t[i]} / ${tr.t.length}`, 20, 30); ctx.textAlign = 'center'; ctx.fillText('? ? ?', 80, 110); ctx.textAlign = 'start';
    ctx.beginPath(); ctx.moveTo(140, 70); ctx.lineTo(240, 70); ctx.moveTo(140, 150); ctx.lineTo(240, 150); ctx.stroke(); ctx.strokeRect(230, 85, 20, 50);
    ctx.fillText(`${KPTS} load settings, ${ohm(RL_MIN)} … ${ohm(RL_MAX)}`, 280, 70);
    ctx.font = '600 13px IBM Plex Mono, monospace'; ctx.fillText(`estimate: Vth ${tr.Ve[i].toFixed(2)} V · Rth ${ohm(tr.Re[i])}`, 280, 104);
    ctx.fillStyle = '#0f7a55'; ctx.fillText(`true:     Vth ${tr.Vt[i].toFixed(2)} V · Rth ${ohm(tr.Rt[i])}`, 280, 126);
    ctx.fillStyle = tr.e[i] < 2 ? '#0f7a55' : '#b8322a'; ctx.fillText(`error ${tr.e[i].toFixed(2)} %`, 280, 150);
  }
  function playground(el, ctx) {
    const { model, esc } = ctx;
    el.innerHTML = `<h3>Try your model on any circuit</h3><p class="small">Choose the hidden V<sub>th</sub> and R<sub>th</sub> of a new sealed circuit. The bench takes ${KPTS} readings (${ohm(RL_MIN)} … ${ohm(RL_MAX)}), your model type is trained on them, and it reports V<sub>th</sub> and R<sub>th</sub> — no circuit analysis needed.</p>
      ${model ? `<div class="grid2"><div><div class="row"><b class="small">V<sub>th</sub></b><input type="range" id="pv" min="1" max="30" step="0.5" value="12" style="width:200px"><b class="mono" id="pvv"></b></div>
      <div class="row"><b class="small">R<sub>th</sub></b><input type="range" id="pr" min="0" max="1000" value="500" style="width:200px"><b class="mono" id="prv"></b></div>
      <div class="row"><button class="btn accent" id="pt">▶ TEST THIS CIRCUIT</button></div><div id="pout" class="small"></div></div><div><canvas id="pc" style="width:100%"></canvas><div class="small muted">dots = readings · gold = your model · green dashed = true Thevenin line</div></div></div>`
      : '<div class="msg info">Submit a model in the ML lab first.</div>'}`;
    if (!model) return;
    const q = s => el.querySelector(s), Rv = () => Math.round(10 * Math.pow(1000, Number(q('#pr').value) / 1000)), show = () => { q('#pvv').textContent = q('#pv').value + ' V'; q('#prv').textContent = ohm(Rv()); };
    let n = 0;
    q('#pv').oninput = show; q('#pr').oninput = show; show();
    q('#pt').onclick = () => {
      const net = { Vth: Number(q('#pv').value), Rth: Rv() }, rows = readings(net, `AIENG|cir|play|${n++}`, 0.01), f = model.refit(rows), [V, Rr] = thevFromModel(f, rows), [V2, R2] = twoPoint(rows);
      q('#pout').innerHTML = `<table class="spec"><tr><th></th><th>V<sub>th</sub></th><th>R<sub>th</sub></th></tr><tr><td>True</td><td class="num">${net.Vth.toFixed(2)} V</td><td class="num">${ohm(net.Rth)}</td></tr>
        <tr><td>Your model (${esc(model.meta.modelType)})</td><td class="num">${V.toFixed(2)} V (${(100 * relErr(V, net.Vth)).toFixed(1)} %)</td><td class="num">${ohm(Rr)} (${(100 * relErr(Rr, net.Rth)).toFixed(1)} %)</td></tr>
        <tr><td>Two-point formula</td><td class="num">${V2.toFixed(2)} V (${(100 * relErr(V2, net.Vth)).toFixed(1)} %)</td><td class="num">${ohm(R2)} (${(100 * relErr(R2, net.Rth)).toFixed(1)} %)</td></tr></table>`;
      vicurve(q('#pc'), rows, f, net, { h: 220 });
    };
  }

  root.TOOL = {
    id: 'cir-thevenin', surveyTopic: 'Thevenin and Norton equivalents', configVersion: 2, courseLine: 'POWE211 · POWE212 ELECTRIC CIRCUITS', title: 'Circuit Reverse-Engineering Challenge', subtitle: 'Finding the Thevenin equivalent of a sealed circuit from load measurements',
    dept: 'FACULTY OF ENGINEERING · DEPARTMENT OF ELECTRICAL AND COMPUTER ENGINEERING', assessment: 'Electric Circuits Technical Assessment',
    cover1: 'covering Thevenin and Norton equivalents, load measurements,', cover2: 'and machine-learning models trained in the browser to reverse-engineer sealed circuits.',
    sketchLabel: 'BLACK-BOX TEST BENCH', sketchSVG, params, systemHTML, sheets: [sh1],
    weights: { ml: 25, sim: 25 },
    ml: {
      title: 'Reverse-engineering with data', task: 'regression', mode: 'browser', defaultN: 1000, threshold: 0.9, stageDesc: 'Bench · dataset · training',
      toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split; Vth and Rth read from the trained model',
      predictors: [{ name: 'RL_ohm', unit: 'Ω', desc: 'load setting' }, { name: 'I_A', unit: 'A', desc: 'load current (model input)' }],
      response: { name: 'V_V', unit: 'V', desc: 'terminal voltage (model output)' },
      explainHTML: () => 'The student measured the sealed circuit at several loads, completed the dataset, trained regression models of the terminal voltage V as a function of the load current I, read V<sub>th</sub> and R<sub>th</sub> from each model and compared them with the sheet-1 analysis.',
      dataset: (p, id, N) => genRows(p, id, Math.min(N, 3000), 0.01),
      renderLab: (el, api) => { const t = thev(api.p); SPEC.references[0].f = x => [t.Vth - t.Rth * x[1]]; return root.Lab.render(el, api, SPEC); },
      buildModel: (j, p, id) => {
        const t = thev(p); SPEC.references[0].f = x => [t.Vth - t.Rth * x[1]];
        const m = root.Lab.buildModel(SPEC, j, p, id); m.type = j.model; m.refit = rows => root.Lab.trainMulti(SPEC, j.model, 'raw', rows, String(id)); return m;
      },
      validate: (m, p, id) => {
        const v = root.Lab.validate(SPEC, m, p, id), rows = genRows(p, id, 1000, m.noise ?? 0.01), sp = root.Lab.splitOf(rows.length, id), d = thevFromModel(m, root.Lab.pickTrain(SPEC, sp, m.meta.nTrain, rows).map(i => rows[i])), t = thev(p);
        v.label = 'R² of the predicted voltage'; v.text = `R² ${v.value.toFixed(4)} · model Vth ${d[0].toFixed(2)} V (theory ${t.Vth.toFixed(2)}) · Rth ${ohm(d[1])} (theory ${ohm(t.Rth)})`; return v;
      },
      reportHTML: (p, rec) => root.Lab.reportHTML(SPEC, rec)
    },
    challenge: {
      title: 'Production test: sealed modules', short: 'Black-box batch', convLabel: 'Two-point formula (2 of the readings)', refLabel: 'True values', indexLabel: 'Learning Index', costLabel: 'mean estimation error [%]', xlabel: 'module (sorted by Rth)',
      settings: [{ key: 'noise', label: 'Meter noise (1σ)', unit: '%', default: 1, min: 0, max: 5, step: 0.5 }, { key: 'modules', label: 'Modules in the batch', unit: '', default: 100, min: 20, max: 300, step: 10 }],
      describe: (p, s) => `A batch of ${s.modules || 100} sealed modules with unknown V<sub>th</sub> (2–24 V) and R<sub>th</sub> (50 Ω – 5 kΩ) is tested: each module is read at ${KPTS} load settings. <b>Conventional</b>: the two-point formula, which uses only the lightest and heaviest load readings. <b>ML</b>: your model type, re-trained on all ${KPTS} readings of each module, with V<sub>th</sub> and R<sub>th</sub> read from it. True values are revealed after the run; the Learning Index shows how much of the two-point error your model removes (100 = perfect).`,
      run, draw, playground, sceneHeight: 190, animSeconds: 8, minIndex: 30,
      metrics: [{ key: 'err', label: 'Mean error', unit: '%', d: 4 }, { key: 'errV', label: 'Vth error', unit: '%', d: 4 }, { key: 'errR', label: 'Rth error', unit: '%', d: 4 }, { key: 'within', label: 'Modules within 2 %', unit: '%', d: 3 }],
      plots: [{ title: 'Rth [Ω] — true vs estimated', series: [{ key: 'Rt', label: 'true Rth', color: '#0d2b55' }, { key: 'Re', label: 'estimated Rth', color: '#a8843a', dash: [4, 3] }] },
        { title: 'error per module [%]', series: [{ key: 'e', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, thev, thevFromModel, twoPoint, SPEC, run, readings }
  };
})(typeof window !== 'undefined' ? window : globalThis);
