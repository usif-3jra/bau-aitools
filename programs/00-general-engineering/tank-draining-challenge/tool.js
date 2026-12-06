/* General Engineering — Fluid Mechanics — Tank Draining Challenge (AI for Engineering v1.0, Y. Ajra)
   Sheet: Torricelli's law with a handbook discharge coefficient. Bench: a real tank drained through a short pipe (entrance
   loss and pipe friction that depend on the flow). The ML model learns the draining time from the initial level and the
   outlet diameter; the challenge sizes the outlets of 100 tanks — Torricelli versus the trained model. */
(function (root) {
  'use strict';
  const C = root.Common, K = root.Kit, g0 = 9.81, NU = 1.0e-6, KIN = 0.5, CD = 0.8, HE = 0.01;
  const HR = [0.2, 1.5], DR = [6, 25], NHID = 300;
  const f2 = x => C.fmt(x, 4), area = dmm => Math.PI * (dmm / 1000) ** 2 / 4;

  function params(id) {
    const R = C.rng('AIENG|tank|' + id), p = { Dt: R.pick([0.4, 0.45, 0.5, 0.55, 0.6]), Lp: R.pick([0.3, 0.4, 0.5, 0.6, 0.8]), eps: R.uniform(0.9, 1.1) };
    p.At = Math.PI * p.Dt * p.Dt / 4; p.h1 = R.pick([0.6, 0.8, 1.0, 1.2]); p.d1 = R.pick([10, 12, 15, 18, 20]); p.seed = Math.floor(R() * 1e9); return p;
  }
  // outlet velocity [m/s] at level h: g·h = v²/2·(1 + K_in + f·L/d), friction factor from the Reynolds number
  function vel(p, h, dmm) {
    const d = dmm / 1000; let v = Math.sqrt(2 * g0 * h) * 0.7;
    for (let i = 0; i < 12; i++) { const Re = Math.max(1, v * d / NU), fl = 64 / Re, ft = 0.316 * Math.pow(Re, -0.25), f = Re < 2300 ? fl : Re > 4000 ? ft : fl + (ft - fl) * (Re - 2300) / 1700; v = Math.sqrt(2 * g0 * h / (1 + KIN + p.eps * f * p.Lp / d)); }
    return v;
  }
  // real draining time [min] from h0 down to the empty mark HE: t = ∫ A_t dh / (a·v(h)), integrated in u = √h
  function timeTrue(p, h0, dmm, hEnd = HE) { const a = area(dmm), n = 48, u0 = Math.sqrt(hEnd), u1 = Math.sqrt(h0), du = (u1 - u0) / n; let s = 0; for (let k = 0; k <= n; k++) { const u = u0 + k * du, w = k === 0 || k === n ? 1 : k % 2 ? 4 : 2; s += w * 2 * u * p.At / (a * vel(p, u * u, dmm)); } return s * du / 3 / 60; }
  const timeTorr = (p, h0, dmm, hEnd = HE) => p.At / (CD * area(dmm)) * Math.sqrt(2 / g0) * (Math.sqrt(h0) - Math.sqrt(hEnd)) / 60;
  const diamTorr = (p, h0, tmin) => 1000 * Math.sqrt(4 / Math.PI * p.At * Math.sqrt(2 / g0) * (Math.sqrt(h0) - Math.sqrt(HE)) / (CD * tmin * 60));

  function rowOf(p, h0, d, R, noise) { return [h0, d, C.roundTo(timeTrue(p, h0, d) * (1 + noise * R.normal()), 0.01)]; }
  function genRows(p, id, n, noise) { const out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|tank|gen|${id}|${i}`); out.push(rowOf(p, C.roundTo(R.uniform(...HR), 0.01), C.roundTo(R.uniform(...DR), 0.5), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|tank|hidden|${id}|${i}`); out.push(rowOf(p, R.uniform(...HR), R.uniform(...DR), R, noise)); } return out; }

  const sh1 = {
    id: 'torr', title: "Torricelli's law", short: 'v, Q, emptying time',
    lead: p => `Your cylindrical tank has diameter D = ${p.Dt} m and is filled to h<sub>0</sub> = ${p.h1} m. It drains through an outlet of diameter d = ${p.d1} mm. Use Torricelli's law with the handbook discharge coefficient C<sub>d</sub> = ${CD} and g = 9.81 m/s².`,
    keys: [{ key: 'v', label: 'Ideal outflow velocity at the start √(2gh₀)', unit: 'm/s' }, { key: 'Q', label: 'Initial flow rate Q = C_d·a·√(2gh₀)', unit: 'L/s' }, { key: 't', label: 'Time to empty the tank completely', unit: 'min' }, { key: 'th', label: 'Time for the level to fall to h₀/2', unit: 'min' }],
    answers: p => ({ v: Math.sqrt(2 * g0 * p.h1), Q: 1000 * CD * area(p.d1) * Math.sqrt(2 * g0 * p.h1), t: timeTorr(p, p.h1, p.d1, 0), th: timeTorr(p, p.h1, p.d1, p.h1 / 2) }),
    solution: p => { const a = sh1.answers(p); return `<p>v = √(2gh<sub>0</sub>) = <b>${f2(a.v)} m/s</b>; Q = C<sub>d</sub>·(πd²/4)·v = <b>${f2(a.Q)} L/s</b>; from A·dh/dt = −C<sub>d</sub>a√(2gh): t = (A/(C<sub>d</sub>a))·√(2/g)·(√h<sub>0</sub> − √h) → to empty <b>${f2(a.t)} min</b>, to half level <b>${f2(a.th)} min</b>.</p>`; }
  };

  function sketchSVG(col) {
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><path d="M90 80 V300 H290 V80"/><path d="M90 170 H290" stroke-dasharray="6 5"/><path d="M290 290 H340 M290 300 H340"/><path d="M340 295 Q370 300 385 360" stroke-dasharray="4 4"/></g>
      <g fill="${col}" opacity=".18"><rect x="91" y="170" width="198" height="129"/></g><g font-family="IBM Plex Mono,monospace" font-size="13" fill="${col}" text-anchor="middle"><text x="190" y="160">h(t)</text><text x="200" y="360">how long to empty?</text><text x="330" y="282">d</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">Torricelli's law with one handbook discharge coefficient treats every outlet the same. In your tank the water leaves through a ${p.Lp} m pipe: entrance losses and pipe friction slow it down, more for small pipes and low levels. You will time the tank, let a model learn its draining time, and then size the outlets of 100 tanks.</p>
      <table class="spec"><tr><th>ITEM</th><th>YOUR TANK</th></tr><tr><td>Tank</td><td>cylinder, D = ${p.Dt} m; outlet pipe ${p.Lp} m long</td></tr><tr><td>Initial level h<sub>0</sub></td><td>${HR[0]} … ${HR[1]} m</td></tr><tr><td>Outlet diameter d</td><td>${DR[0]} … ${DR[1]} mm</td></tr>
      <tr><td>Measured</td><td>time until the level reaches the 1 cm empty mark (min)</td></tr><tr><td>Model input → output</td><td class="mono">h<sub>0</sub>, d → t</td></tr></table>`;
  }
  function tankScene(g, W, H, p, h0, h, dmm, o = {}) {
    const top = 20, bot = H - 34, x0 = 40, x1 = Math.min(W * 0.5, x0 + 220), sc = (bot - top) / 1.6, yh = bot - h * sc;
    g.fillStyle = 'rgba(11,107,211,.25)'; g.fillRect(x0, yh, x1 - x0, bot - yh);
    g.strokeStyle = '#0d2b55'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x0, top); g.lineTo(x0, bot); g.lineTo(x1, bot); g.lineTo(x1, top); g.stroke();
    g.setLineDash([4, 4]); g.strokeStyle = '#8796a8'; g.beginPath(); g.moveTo(x0, bot - h0 * sc); g.lineTo(x1, bot - h0 * sc); g.stroke(); g.setLineDash([]);
    const pw = Math.max(3, dmm / 2.5); g.strokeStyle = '#0d2b55'; g.beginPath(); g.moveTo(x1, bot - 6 - pw); g.lineTo(x1 + 50, bot - 6 - pw); g.moveTo(x1, bot - 6); g.lineTo(x1 + 50, bot - 6); g.stroke();
    if (h > HE * 1.5) { const v = vel(p, h, dmm), L = Math.min(W - x1 - 60, 25 * v); g.strokeStyle = 'rgba(11,107,211,.8)'; g.lineWidth = pw * 0.8; g.beginPath(); g.moveTo(x1 + 50, bot - 6 - pw / 2); g.quadraticCurveTo(x1 + 50 + L, bot - 6, x1 + 50 + L * 1.3, H - 4); g.stroke(); g.lineWidth = 1; }
    g.fillStyle = '#0d2b55'; g.font = '600 12.5px IBM Plex Mono, monospace'; g.fillText(`h = ${h.toFixed(2)} m`, x0 + 8, Math.max(top + 14, yh - 6)); g.fillText(`d = ${dmm} mm`, x1 + 6, bot - 14 - pw);
    if (o.text) { g.font = '600 12.5px IBM Plex Mono, monospace'; (Array.isArray(o.text) ? o.text : [o.text]).forEach((t, k) => g.fillText(t, x1 + 60, top + 18 + 20 * k)); }
  }
  // level after a fraction e of the real draining time (for animation): invert t(h) by bisection
  function levelAt(p, h0, dmm, e) { const T = timeTrue(p, h0, dmm), tgt = e * T; let a = HE, b = h0; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (T - timeTrue(p, h0, dmm, m) > tgt) a = m; else b = m; } return (a + b) / 2; }
  function bench(el, ctx) {
    const p = ctx.p;
    K.bench(el, ctx, {
      tag: 'tank', height: 240, animMs: 2000,
      text: `Your tank (D = ${p.Dt} m, outlet pipe ${p.Lp} m). Fill it to a level, fit an outlet, press RUN TEST and stop the watch when the level reaches the empty mark.`,
      sliders: [{ key: 'h', label: 'Level h<sub>0</sub>', min: HR[0], max: HR[1], step: 0.01, def: 1, unit: 'm' }, { key: 'd', label: 'Outlet d', min: DR[0], max: DR[1], step: 0.5, def: 15, unit: 'mm' }],
      measure: (v, R, noise) => rowOf(p, v.h, v.d, R, noise),
      readout: r => `h<sub>0</sub> = ${r[0]} m, d = ${r[1]} mm → <b>empty after ${r[2]} min</b> (Torricelli says ${f2(timeTorr(p, r[0], r[1]))} min)`,
      draw: (g, W, H, v, row, e) => { const h = e === undefined ? v.h : e < 1 ? levelAt(p, v.h, v.d, e) : HE; tankScene(g, W, H, p, v.h, h, v.d, { text: e === undefined ? ['⏱ 0.0 min'] : [`⏱ ${(e < 1 ? e * timeTrue(p, v.h, v.d) : row[2]).toFixed(1)} min`] }); }
    });
  }
  const SPEC = {
    toolId: 'gen-tank', nIn: 2, nHidden: NHID, minManual: 3, benchTitle: 'Bench — your tank',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 't', label: 'Draining time t', unit: 'min', range: p => [0, timeTrue(p, HR[1], 8)] }],
    features: { raw: { label: 'Level and outlet', short: 'h0, d', f: x => [x[0], x[1]] } },
    cols: [{ h: 'h<sub>0</sub> [m]', v: r => r[0], t: 'f' }, { h: 'd [mm]', v: r => r[1], t: 'f' }, { h: 't [min]', v: r => r[2], t: 'g' }],
    csvHeader: ['level_m', 'outlet_mm', 'time_min'], genRows, hiddenSet,
    refs: p => [{ name: "Torricelli's law (C_d = 0.8)", f: x => [timeTorr(p, x[0], x[1])] }],
    intro: 'Everything in this stage runs in your browser. <b>1</b> drain your tank from different levels through different outlets (at least three tests), <b>2</b> let the tool complete the dataset, <b>3</b> train the models and compare them with Torricelli\'s law, <b>4</b> submit your best model.',
    genNote: `Generated rows are more draining tests of the same tank at random levels (${HR[0]}–${HR[1]} m) and outlet diameters (${DR[0]}–${DR[1]} mm).`,
    bench
  };

  /* ---------- challenge: size 100 outlets ---------- */
  function tanks(p, s) { const R = C.rng(`AIENG|tank|batch|${p.seed}`); return Array.from({ length: s.tanks || 100 }, () => { const h0 = C.roundTo(R.uniform(0.4, 1.4), 0.05); return { h0, T: C.roundTo(timeTrue(p, h0, R.uniform(8, 22)), 0.5) }; }); }
  function size(mode, p, k) {
    if (mode === 'conventional') return diamTorr(p, k.h0, k.T);
    if (mode === 'reference') return K.invert(d => -timeTrue(p, k.h0, d), DR[0], DR[1] + 5, -k.T, { first: true, n: 40 });
    return K.invert(d => -mode([k.h0, d])[0], DR[0], DR[1], -k.T, { first: true, n: 250 });
  }
  function run(p, s, mode) {
    const tr = { t: [], d: [], dx: [], err: [], h0: [], T: [], Tr: [] };
    tanks(p, s).forEach((k, i) => { const d = size(mode, p, k), dx = size('reference', p, k), Tr = timeTrue(p, k.h0, d); tr.t.push(i + 1); tr.d.push(d); tr.dx.push(dx); tr.Tr.push(Tr); tr.err.push(100 * Math.abs(Tr - k.T) / k.T); tr.h0.push(k.h0); tr.T.push(k.T); });
    const n = tr.t.length, me = K.mean(tr.err);
    return { trace: tr, cost: me, metrics: { err: me, ok: 100 * tr.err.filter(e => e <= 2).length / n, worst: Math.max(...tr.err) } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const ph = (performance.now() / 2500) % 1, h = levelAt(p, tr.h0[i], tr.d[i], ph);
    tankScene(ctx, W, H, p, tr.h0[i], h, +tr.d[i].toFixed(1), { text: [`tank ${tr.t[i]} / ${tr.t.length}`, `must empty in ${tr.T[i]} min`, `outlet ${tr.d[i].toFixed(1)} mm (exact ${tr.dx[i].toFixed(1)})`, `really empties in ${tr.Tr[i].toFixed(1)} min`, `error ${tr.err[i].toFixed(1)} %`] });
  }
  function playground(el, ctx) {
    const p = ctx.p;
    K.playground(el, ctx, {
      title: 'Size any outlet', text: 'Choose the starting level and how long the tank must take to empty. Your model and Torricelli\'s law each choose an outlet diameter; the real tank shows the actual time.',
      sliders: [{ key: 'h0', label: 'Level h<sub>0</sub>', min: 0.4, max: 1.4, step: 0.05, def: 1, unit: 'm' }, { key: 'T', label: 'Empty in', min: 3, max: 60, step: 0.5, def: 15, unit: 'min' }],
      evaluate: (v, model) => {
        const k = { h0: v.h0, T: v.T }, dm = size(model, p, k), dt = size('conventional', p, k), Tm = timeTrue(p, v.h0, dm), Tt = timeTrue(p, v.h0, dt);
        return { head: ['', 'outlet', 'real time', 'error'], rows: [['Your model', dm.toFixed(2) + ' mm', Tm.toFixed(2) + ' min', (100 * Math.abs(Tm - v.T) / v.T).toFixed(1) + ' %'], ["Torricelli's law", dt.toFixed(2) + ' mm', Tt.toFixed(2) + ' min', (100 * Math.abs(Tt - v.T) / v.T).toFixed(1) + ' %']],
          draw: (g, W, H, e) => tankScene(g, W, H, p, v.h0, levelAt(p, v.h0, dm, Math.min(1, e)), +dm.toFixed(1), { text: ['your model\'s outlet', `⏱ ${(e * Tm).toFixed(1)} min`] }) };
      }
    });
  }

  root.TOOL = {
    id: 'gen-tank', surveyTopic: "fluid flow and Torricelli's law", configVersion: 1, courseLine: 'GENERAL ENGINEERING · FLUID MECHANICS', title: 'Tank Draining Challenge', subtitle: "Sizing outlets when Torricelli's law is not enough",
    dept: 'FACULTY OF ENGINEERING · GENERAL ENGINEERING', assessment: 'Fluid Mechanics Technical Assessment',
    cover1: "covering Torricelli's law, discharge coefficients and draining time,", cover2: 'and machine-learning models trained in the browser to size real outlets.',
    sketchLabel: 'DRAINING TANK', sketchSVG, params, systemHTML, sheets: [sh1], weights: { ml: 25, sim: 25 },
    ml: K.mlBlock(SPEC, {
      title: 'Learning the real tank', toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split',
      predictors: [{ name: 'level_m', unit: 'm', desc: 'initial level' }, { name: 'outlet_mm', unit: 'mm', desc: 'outlet diameter' }], response: { name: 'time_min', unit: 'min', desc: 'draining time' },
      explainHTML: () => "The student timed the real tank from several levels through several outlets, completed the dataset and trained regression models of the draining time, compared with Torricelli's law."
    }),
    challenge: {
      title: 'Plant design: size 100 outlets', short: '100 tanks', convLabel: "Torricelli's law (C_d = 0.8)", refLabel: 'Exact outlet (true flow)', indexLabel: 'Design Index', costLabel: 'mean time error [%]', xlabel: 'tank',
      settings: [{ key: 'noise', label: 'Stopwatch noise (1σ)', unit: '%', default: 1, min: 0, max: 5, step: 0.5 }, { key: 'tanks', label: 'Tanks', unit: '', default: 100, min: 20, max: 200, step: 10 }],
      describe: (p, s) => `${s.tanks || 100} tanks like yours start at different levels (0.4–1.4 m) and each must empty in a given time. Only the outlet diameter can be chosen. <b>Conventional</b>: the diameter from Torricelli's law with C<sub>d</sub> = ${CD}. <b>ML</b>: the diameter at which your model predicts the required time. A tank is on time when it empties within 2 % of the required time. The Design Index shows how much of the Torricelli error your model removes (100 = perfect).`,
      run, draw, playground, sceneHeight: 240, animSeconds: 10, minIndex: 50,
      metrics: [{ key: 'err', label: 'Mean time error', unit: '%', d: 4 }, { key: 'ok', label: 'On time (±2 %)', unit: '%', d: 3 }, { key: 'worst', label: 'Worst error', unit: '%', d: 3 }],
      plots: [{ title: 'outlet diameter [mm] — exact vs chosen', series: [{ key: 'dx', label: 'exact', color: '#0d2b55' }, { key: 'd', label: 'chosen', color: '#a8843a', dash: [4, 3] }] }, { title: 'time error [%]', series: [{ key: 'err', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, run, timeTrue, SPEC }
  };
})(typeof window !== 'undefined' ? window : globalThis);
