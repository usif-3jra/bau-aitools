/* General Engineering — Thermodynamics / Heat Transfer — Cooling Cup Challenge (AI for Engineering v1.0, Y. Ajra)
   Sheet: Newton's law of cooling. Bench: a real cup (natural convection grows faster than linearly with the temperature
   difference, and evaporation is strong when the drink is hot). The ML model learns T(T0, t); the challenge predicts when
   100 drinks reach their serving temperature — Newton's law versus the trained model. */
(function (root) {
  'use strict';
  const C = root.Common, K = root.Kit;
  const T0R = [60, 95], TR = [0, 60], NHID = 300, DT = 0.05;
  const f2 = x => C.fmt(x, 4);
  const CUPS = [{ name: 'ceramic mug', kc: [0.026, 0.034] }, { name: 'paper cup', kc: [0.034, 0.044] }, { name: 'glass cup', kc: [0.03, 0.04] }];

  function params(id) {
    const R = C.rng('AIENG|cool|' + id), cup = R.pick(CUPS), p = { cup: cup.name, Ta: R.pick([20, 22, 24, 26]), kc: R.uniform(...cup.kc), fe: R.uniform(0.5, 0.9) };
    const conv90 = p.kc * (90 - p.Ta) * Math.pow((90 - p.Ta) / 40, 0.3); p.ke = p.fe * conv90 / (Math.exp(40 / 14) - Math.exp((p.Ta - 50) / 14));
    p.kN = C.roundTo(rate(p, p.Ta + 25) / 25, 0.001); // datasheet value: measured once, at a 25 °C difference
    p.T01 = R.pick([80, 85, 90, 95]); p.t1 = R.pick([5, 8, 10, 12, 15]); p.Td = R.pick([55, 60, 65]);
    p.seed = Math.floor(R() * 1e9); return p;
  }
  // real cooling rate [°C/min] at drink temperature T: natural convection + radiation (∝ ΔT^1.3) + evaporation
  function rate(p, T) { const d = Math.max(0, T - p.Ta); return p.kc * d * Math.pow(d / 40, 0.3) + p.ke * (Math.exp((T - 50) / 14) - Math.exp((p.Ta - 50) / 14)); }
  function tempTrue(p, T0, t) { let T = T0; const n = Math.ceil(t / DT), h = t / Math.max(1, n); for (let i = 0; i < n; i++) { const k1 = rate(p, T), k2 = rate(p, T - h * k1 / 2), k3 = rate(p, T - h * k2 / 2), k4 = rate(p, T - h * k3); T -= h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); } return T; }
  function timeTrue(p, T0, Td) { if (Td >= T0) return 0; let T = T0, t = 0; while (t < 200) { const k1 = rate(p, T), k2 = rate(p, T - DT * k1 / 2), k3 = rate(p, T - DT * k2 / 2), k4 = rate(p, T - DT * k3), Tn = T - DT / 6 * (k1 + 2 * k2 + 2 * k3 + k4); if (Tn <= Td) return t + DT * (T - Td) / (T - Tn); T = Tn; t += DT; } return t; }
  const tempNewton = (p, T0, t) => p.Ta + (T0 - p.Ta) * Math.exp(-p.kN * t);
  const timeNewton = (p, T0, Td) => Math.log((T0 - p.Ta) / (Td - p.Ta)) / p.kN;

  function rowOf(p, T0, t, R, noise) { const T = tempTrue(p, T0, t); return [T0, t, C.roundTo(p.Ta + (T - p.Ta) * (1 + noise * R.normal()), 0.1)]; }
  function genRows(p, id, n, noise) { const out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|cool|gen|${id}|${i}`); out.push(rowOf(p, Math.round(R.uniform(...T0R)), C.roundTo(R.uniform(...TR), 0.5), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|cool|hidden|${id}|${i}`); out.push(rowOf(p, R.uniform(...T0R), R.uniform(...TR), R, noise)); } return out; }

  const sh1 = {
    id: 'newton', title: "Newton's law of cooling", short: 'T(t), time, rate, half-time',
    lead: p => `Your ${p.cup} cools in a room at T<sub>a</sub> = ${p.Ta} °C. The supplier's datasheet gives the cooling constant k = ${p.kN} 1/min for Newton's law T(t) = T<sub>a</sub> + (T<sub>0</sub> − T<sub>a</sub>)e<sup>−kt</sup>. The drink is poured at T<sub>0</sub> = ${p.T01} °C.`,
    keys: [{ key: 'T', label: 'Temperature after the given time t₁', unit: '°C' }, { key: 't', label: 'Time to reach the serving temperature', unit: 'min' }, { key: 'r', label: 'Cooling rate just after pouring', unit: '°C/min' }, { key: 'h', label: 'Time for the difference T − Tₐ to halve', unit: 'min' }],
    answers: p => ({ T: tempNewton(p, p.T01, p.t1), t: timeNewton(p, p.T01, p.Td), r: p.kN * (p.T01 - p.Ta), h: Math.log(2) / p.kN }),
    solution: p => { const a = sh1.answers(p); return `<p>T(${p.t1}) = ${p.Ta} + (${p.T01} − ${p.Ta})e<sup>−${p.kN}·${p.t1}</sup> = <b>${f2(a.T)} °C</b>; t = ln[(T<sub>0</sub> − T<sub>a</sub>)/(${p.Td} − T<sub>a</sub>)]/k = <b>${f2(a.t)} min</b>; dT/dt = −k(T<sub>0</sub> − T<sub>a</sub>) → <b>${f2(a.r)} °C/min</b>; half-time ln2/k = <b>${f2(a.h)} min</b>.</p>`; }
  };
  const lead1 = sh1.lead; sh1.lead = p => lead1(p) + ` Use t₁ = ${p.t1} min for question 1 and a serving temperature of ${p.Td} °C for question 2.`;

  function sketchSVG(col) {
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><path d="M120 170 h150 l-14 150 h-122 z"/><path d="M270 200 q44 0 44 40 q0 40 -50 40"/><path d="M160 150 q-12 -22 0 -44 q12 -22 0 -44 M195 150 q-12 -22 0 -44 q12 -22 0 -44 M230 150 q-12 -22 0 -44 q12 -22 0 -44" stroke-dasharray="4 4"/>
      <rect x="330" y="120" width="16" height="170" rx="8"/></g><g fill="${col}"><circle cx="338" cy="296" r="12"/><rect x="334" y="190" width="8" height="100"/></g>
      <g font-family="IBM Plex Mono,monospace" font-size="13" fill="${col}" text-anchor="middle"><text x="195" y="360">when is it ready to drink?</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">A hot drink cools faster than Newton's law predicts while it is very hot (strong evaporation and convection) and more slowly when it is near room temperature. The datasheet constant k was measured once, at one temperature. You will measure your cup, let a model learn its cooling, and then predict when 100 drinks are ready to serve.</p>
      <table class="spec"><tr><th>ITEM</th><th>YOUR CUP</th></tr><tr><td>Cup</td><td>${p.cup}, room at ${p.Ta} °C</td></tr><tr><td>Datasheet k (Newton)</td><td>${p.kN} 1/min</td></tr><tr><td>Pouring temperature T<sub>0</sub></td><td>${T0R[0]} … ${T0R[1]} °C</td></tr><tr><td>Time since pouring t</td><td>${TR[0]} … ${TR[1]} min</td></tr>
      <tr><td>Measured</td><td>drink temperature T (thermometer, 0.1 °C)</td></tr><tr><td>Model input → output</td><td class="mono">T<sub>0</sub>, t → T</td></tr></table>`;
  }
  const tcol = T => { const u = Math.max(0, Math.min(1, (T - 20) / 75)); return `rgb(${Math.round(110 + 120 * u)},${Math.round(70 + 20 * (1 - u))},${Math.round(40 + 30 * (1 - u))})`; };
  function cup(g, x, y, T, label, o = {}) {
    g.fillStyle = tcol(T); g.beginPath(); g.moveTo(x - 40, y - 60); g.lineTo(x + 40, y - 60); g.lineTo(x + 32, y + 30); g.lineTo(x - 32, y + 30); g.closePath(); g.fill();
    g.strokeStyle = '#0d2b55'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 44, y - 72); g.lineTo(x + 44, y - 72); g.lineTo(x + 34, y + 34); g.lineTo(x - 34, y + 34); g.closePath(); g.stroke();
    g.beginPath(); g.arc(x + 48, y - 20, 16, -1.2, 1.2); g.stroke();
    const n = Math.max(0, Math.round((T - 45) / 12)), ph = (performance.now() / 600) % 1; g.strokeStyle = 'rgba(13,43,85,.35)';
    for (let k = 0; k < n; k++) { const sx = x - 20 + k * 14; g.beginPath(); for (let j = 0; j <= 10; j++) { const yy = y - 80 - j * 5, xx = sx + 4 * Math.sin((j / 10 + ph) * 6.28); g[j ? 'lineTo' : 'moveTo'](xx, yy); } g.stroke(); }
    g.fillStyle = '#0d2b55'; g.font = '600 13px IBM Plex Mono, monospace'; g.textAlign = 'center'; g.fillText(`${T.toFixed(1)} °C`, x, y + 54); g.font = '11px IBM Plex Mono, monospace'; if (label) g.fillText(label, x, y + 70); g.textAlign = 'start';
  }
  function bench(el, ctx) {
    const p = ctx.p;
    K.bench(el, ctx, {
      tag: 'cool', height: 240, animMs: 1800,
      text: `Your ${p.cup} in a room at ${p.Ta} °C. Choose the pouring temperature and how long to wait, press RUN TEST and read the thermometer.`,
      sliders: [{ key: 'T0', label: 'Poured at T<sub>0</sub>', min: T0R[0], max: T0R[1], step: 1, def: 90, unit: '°C' }, { key: 't', label: 'Wait t', min: TR[0], max: TR[1], step: 0.5, def: 10, unit: 'min' }],
      measure: (v, R, noise) => rowOf(p, v.T0, v.t, R, noise),
      readout: r => `T<sub>0</sub> = ${r[0]} °C, after ${r[1]} min → <b>T = ${r[2]} °C</b> (Newton's law says ${f2(tempNewton(p, r[0], r[1]))} °C)`,
      draw: (g, W, H, v, row, e) => { const t = (e ?? 0) * v.t, T = e === undefined ? v.T0 : (e < 1 ? tempTrue(p, v.T0, t) : row[2]); cup(g, W / 2 - 20, H / 2 + 6, T, e === undefined ? 'just poured' : `t = ${t.toFixed(1)} min`); }
    });
  }
  const SPEC = {
    toolId: 'gen-cooling', nIn: 2, nHidden: NHID, minManual: 3, benchTitle: 'Bench — your cup',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 'T', label: 'Drink temperature T', unit: '°C', range: p => [p.Ta, T0R[1]] }],
    features: { raw: { label: 'Pouring temperature and time', short: 'T0, t', f: x => [x[0], x[1]] } },
    cols: [{ h: 'T<sub>0</sub> [°C]', v: r => r[0], t: 'f' }, { h: 't [min]', v: r => r[1], t: 'f' }, { h: 'T [°C]', v: r => r[2], t: 'g' }],
    csvHeader: ['pour_temp_C', 'time_min', 'temp_C'], genRows, hiddenSet,
    refs: p => [{ name: "Newton's law with the datasheet k", f: x => [tempNewton(p, x[0], x[1])] }],
    intro: 'Everything in this stage runs in your browser. <b>1</b> measure your cup at different pouring temperatures and times (at least three tests), <b>2</b> let the tool complete the dataset, <b>3</b> train the models and compare them with Newton\'s law, <b>4</b> submit your best model.',
    genNote: `Generated rows are more measurements of the same cup, poured at ${T0R[0]}–${T0R[1]} °C and read after 0–${TR[1]} min.`,
    bench
  };

  /* ---------- challenge: serve 100 drinks ---------- */
  function orders(p, s) { const R = C.rng(`AIENG|cool|orders|${p.seed}`); return Array.from({ length: s.drinks || 100 }, () => ({ T0: Math.round(R.uniform(80, 95)), Td: Math.round(R.uniform(50, 65)) })); }
  function when(mode, p, o) {
    if (mode === 'conventional') return timeNewton(p, o.T0, o.Td);
    if (mode === 'reference') return timeTrue(p, o.T0, o.Td);
    return K.invert(t => -mode([o.T0, t])[0], TR[0], TR[1], -o.Td, { first: true, n: 240 });
  }
  function run(p, s, mode) {
    const tr = { t: [], tc: [], tx: [], err: [], Ts: [], Td: [], T0: [] };
    orders(p, s).forEach((o, i) => { const tc = when(mode, p, o), tx = timeTrue(p, o.T0, o.Td); tr.t.push(i + 1); tr.tc.push(tc); tr.tx.push(tx); tr.err.push(Math.abs(tc - tx)); tr.Ts.push(tempTrue(p, o.T0, tc)); tr.Td.push(o.Td); tr.T0.push(o.T0); });
    const n = tr.t.length, me = K.mean(tr.err);
    return { trace: tr, cost: me, metrics: { err: me, ok: 100 * tr.err.filter(e => e <= 1).length / n, off: 100 * tr.Ts.filter((T, i) => Math.abs(T - tr.Td[i]) > 2).length / n, worst: Math.max(...tr.err) } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const Ts = tr.Ts[i], d = Ts - tr.Td[i], lab = Math.abs(d) <= 1 ? 'just right' : d > 0 ? 'too hot!' : 'too cold';
    cup(ctx, W * 0.3, H / 2 + 10, Ts, lab);
    ctx.fillStyle = '#0d2b55'; ctx.font = '600 13px IBM Plex Mono, monospace';
    ctx.fillText(`drink ${tr.t[i]} / ${tr.t.length}`, W * 0.52, 50); ctx.fillText(`poured at ${tr.T0[i]} °C, wanted at ${tr.Td[i]} °C`, W * 0.52, 74);
    ctx.fillText(`served after ${tr.tc[i].toFixed(1)} min (exact ${tr.tx[i].toFixed(1)} min)`, W * 0.52, 98);
    ctx.fillStyle = Math.abs(d) <= 1 ? '#0f7a55' : '#b8322a'; ctx.fillText(`actual temperature ${Ts.toFixed(1)} °C — ${lab}`, W * 0.52, 122);
  }
  function playground(el, ctx) {
    const p = ctx.p;
    K.playground(el, ctx, {
      title: 'Serve any drink', text: 'Choose the pouring temperature and the temperature the customer wants. Your model and Newton\'s law each say when to serve; the real cup shows what the customer gets.',
      sliders: [{ key: 'T0', label: 'Poured at', min: 75, max: 95, step: 1, def: 90, unit: '°C' }, { key: 'Td', label: 'Wanted at', min: 45, max: 70, step: 1, def: 60, unit: '°C' }],
      evaluate: (v, model) => {
        const o = { T0: v.T0, Td: v.Td }, tm = when(model, p, o), tn = when('conventional', p, o), tx = timeTrue(p, v.T0, v.Td), Tm = tempTrue(p, v.T0, tm), Tn = tempTrue(p, v.T0, tn);
        return { head: ['', 'serve after', 'real temperature', 'timing error'], rows: [['Your model', tm.toFixed(1) + ' min', Tm.toFixed(1) + ' °C', Math.abs(tm - tx).toFixed(1) + ' min'], ["Newton's law", tn.toFixed(1) + ' min', Tn.toFixed(1) + ' °C', Math.abs(tn - tx).toFixed(1) + ' min'], ['Exact', tx.toFixed(1) + ' min', v.Td.toFixed(1) + ' °C', '—']],
          draw: (g, W, H, e) => { cup(g, W * 0.28, H / 2 + 6, e < 1 ? tempTrue(p, v.T0, e * tn) : Tn, "Newton's law"); cup(g, W * 0.72, H / 2 + 6, e < 1 ? tempTrue(p, v.T0, e * tm) : Tm, 'your model'); } };
      }
    });
  }

  root.TOOL = {
    id: 'gen-cooling', surveyTopic: "heat transfer and Newton's law of cooling", configVersion: 1, courseLine: 'GENERAL ENGINEERING · THERMODYNAMICS', title: 'Cooling Cup Challenge', subtitle: 'Predicting when a hot drink is ready, beyond Newton\'s law',
    dept: 'FACULTY OF ENGINEERING · GENERAL ENGINEERING', assessment: 'Thermodynamics Technical Assessment',
    cover1: "covering Newton's law of cooling and its limits,", cover2: 'and machine-learning models trained in the browser to predict real cooling.',
    sketchLabel: 'COOLING CUP', sketchSVG, params, systemHTML, sheets: [sh1], weights: { ml: 25, sim: 25 },
    ml: K.mlBlock(SPEC, {
      title: 'Learning the real cup', toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split',
      predictors: [{ name: 'pour_temp_C', unit: '°C', desc: 'pouring temperature' }, { name: 'time_min', unit: 'min', desc: 'time since pouring' }], response: { name: 'temp_C', unit: '°C', desc: 'drink temperature' },
      explainHTML: () => "The student measured the real cup at several pouring temperatures and times, completed the dataset and trained regression models of the drink temperature, compared with Newton's law using the datasheet constant."
    }),
    challenge: {
      title: 'Coffee shop: 100 orders', short: '100 drinks', convLabel: "Newton's law (datasheet k)", refLabel: 'Exact time (true physics)', indexLabel: 'Serving Index', costLabel: 'mean timing error [min]', xlabel: 'order',
      settings: [{ key: 'noise', label: 'Thermometer noise (1σ of T − Tₐ)', unit: '%', default: 1, min: 0, max: 5, step: 0.5 }, { key: 'drinks', label: 'Orders', unit: '', default: 100, min: 20, max: 200, step: 10 }],
      describe: (p, s) => `${s.drinks || 100} drinks are poured at 80–95 °C and each customer wants a different temperature (50–65 °C). You must say when to serve. <b>Conventional</b>: the time from Newton's law with the datasheet k. <b>ML</b>: the time at which your model predicts the drink reaches the wanted temperature. A drink is served right when the timing is within 1 min. The Serving Index shows how much of Newton's timing error your model removes (100 = perfect).`,
      run, draw, playground, sceneHeight: 240, animSeconds: 10, minIndex: 50,
      metrics: [{ key: 'err', label: 'Mean timing error', unit: 'min', d: 4 }, { key: 'ok', label: 'Within ±1 min', unit: '%', d: 3 }, { key: 'off', label: 'Off by more than 2 °C', unit: '%', d: 3 }, { key: 'worst', label: 'Worst error', unit: 'min', d: 3 }],
      plots: [{ title: 'serving time [min] — exact vs chosen', series: [{ key: 'tx', label: 'exact', color: '#0d2b55' }, { key: 'tc', label: 'chosen', color: '#a8843a', dash: [4, 3] }] }, { title: 'timing error [min]', series: [{ key: 'err', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, run, tempTrue, timeTrue, SPEC }
  };
})(typeof window !== 'undefined' ? window : globalThis);
