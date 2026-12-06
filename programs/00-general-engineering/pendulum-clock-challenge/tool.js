/* General Engineering — Physics I — Pendulum Clock Challenge (AI for Engineering v1.0, Y. Ajra)
   Sheet: small-angle pendulum formulas. Bench: a real pendulum (finite bob, any amplitude). The ML model learns the
   period from length and release angle; the challenge sets the length of 100 clocks — textbook formula versus model. */
(function (root) {
  'use strict';
  const C = root.Common, K = root.Kit, g0 = 9.81;
  const LL = [0.2, 2.0], AA = [5, 80], NHID = 300, DAY = 86400;
  const rad = d => d * Math.PI / 180, f2 = x => C.fmt(x, 4);
  function ellipK(k) { let a = 1, b = Math.sqrt(1 - k * k); for (let i = 0; i < 12; i++) { const an = (a + b) / 2; b = Math.sqrt(a * b); a = an; } return Math.PI / (2 * a); }

  function params(id) {
    const R = C.rng('AIENG|pend|' + id), p = { r: R.pick([0.03, 0.04, 0.05, 0.06, 0.08]) };
    p.L1 = R.pick([0.45, 0.6, 0.75, 0.9, 1.1, 1.3, 1.5]); p.T2 = R.pick([1.2, 1.4, 1.6, 1.8, 2.2, 2.4]); p.th1 = R.pick([20, 25, 30, 35, 40, 50]);
    p.seed = Math.floor(R() * 1e9); return p;
  }
  // real period: physical pendulum (sphere of radius r on a light rod, L to the centre) at amplitude a
  const periodTrue = (p, L, a) => 2 * Math.PI * Math.sqrt((L * L + 0.4 * p.r * p.r) / (g0 * L)) * 2 * ellipK(Math.sin(rad(a) / 2)) / Math.PI;
  const periodFormula = L => 2 * Math.PI * Math.sqrt(L / g0);
  const lengthFormula = T => g0 * (T / (2 * Math.PI)) ** 2;

  function rowOf(p, L, a, R, noise) { return [L, a, C.roundTo(periodTrue(p, L, a) * (1 + noise * R.normal()), 0.0001)]; }
  function genRows(p, id, n, noise) { const out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|pend|gen|${id}|${i}`); out.push(rowOf(p, C.roundTo(R.uniform(...LL), 0.01), Math.round(R.uniform(...AA)), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|pend|hidden|${id}|${i}`); out.push(rowOf(p, R.uniform(...LL), R.uniform(...AA), R, noise)); } return out; }

  const sh1 = {
    id: 'pend', title: 'The simple pendulum (small swings)', short: 'T, f, L, v',
    lead: p => `Use the small-angle (textbook) model of a simple pendulum with g = 9.81 m/s². Your pendulum is L = ${p.L1} m long. For question 3 the clock must tick with a period of ${p.T2} s. For question 4 the bob is released from ${p.th1}°.`,
    keys: [{ key: 'T', label: 'Period T of your pendulum', unit: 's' }, { key: 'f', label: 'Frequency f', unit: 'Hz' }, { key: 'L', label: 'Length for the required period', unit: 'm' }, { key: 'v', label: 'Speed of the bob at the bottom (energy method)', unit: 'm/s' }],
    answers: p => { const T = periodFormula(p.L1); return { T, f: 1 / T, L: lengthFormula(p.T2), v: Math.sqrt(2 * g0 * p.L1 * (1 - Math.cos(rad(p.th1)))) }; },
    solution: p => { const a = sh1.answers(p); return `<p>T = 2π√(L/g) = <b>${f2(a.T)} s</b>; f = 1/T = <b>${f2(a.f)} Hz</b>; L = g(T/2π)² = <b>${f2(a.L)} m</b>; ½mv² = mgL(1 − cos θ) gives v = <b>${f2(a.v)} m/s</b>.</p>`; }
  };

  function sketchSVG(col) {
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><path d="M120 70 H300"/><path d="M210 70 L300 250"/><path d="M210 70 L210 270" stroke-dasharray="5 5"/><path d="M210 140 A70 70 0 0 0 241 133"/><circle cx="210" cy="300" r="40"/><path d="M210 300 V272 M210 300 L230 312"/></g>
      <g fill="${col}"><circle cx="300" cy="250" r="16"/><circle cx="210" cy="70" r="4"/></g><g font-family="IBM Plex Mono,monospace" font-size="13" fill="${col}"><text x="232" y="128">θ</text><text x="266" y="150">L</text><text x="160" y="360">a clock that keeps time</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">A pendulum clock counts swings. The textbook period T = 2π√(L/g) assumes tiny swings and a point-size bob. Your real pendulum has a bob of radius ${p.r * 100} cm and may swing wide. You will time it, let a model learn its period, and then set the length of 100 clocks so that they keep time.</p>
      <table class="spec"><tr><th>ITEM</th><th>YOUR PENDULUM</th></tr><tr><td>Bob</td><td>steel sphere, radius ${p.r * 100} cm</td></tr><tr><td>Length L (pivot to bob centre)</td><td>${LL[0]} … ${LL[1]} m</td></tr><tr><td>Release angle θ</td><td>${AA[0]}° … ${AA[1]}°</td></tr>
      <tr><td>Measured</td><td>period T (time of 10 swings ÷ 10)</td></tr><tr><td>Model input → output</td><td class="mono">L, θ → T</td></tr></table>`;
  }
  function pend(g, W, H, L, ang, r, o = {}) { // draw a pendulum at angle ang (deg), length L (m) scaled to fit
    const px = o.x ?? W / 2, py = 26, sc = o.sc ?? (H - 70) / LL[1], x = px + L * sc * Math.sin(rad(ang)), y = py + L * sc * Math.cos(rad(ang));
    g.strokeStyle = '#0d2b55'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(px - 60, py); g.lineTo(px + 60, py); g.stroke();
    g.setLineDash([4, 4]); g.strokeStyle = '#c9d3e1'; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + L * sc + 10); g.stroke(); g.setLineDash([]);
    g.strokeStyle = '#0d2b55'; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); g.fillStyle = o.color || '#0b6bd3'; g.beginPath(); g.arc(x, y, Math.max(5, r * sc), 0, 7); g.fill();
  }
  function bench(el, ctx) {
    const p = ctx.p;
    K.bench(el, ctx, {
      tag: 'pend', height: 260, animMs: 2600,
      text: `Your pendulum (bob radius ${p.r * 100} cm). Set the length and the release angle, press RUN TEST: the stopwatch times 10 swings.`,
      sliders: [{ key: 'L', label: 'Length L', min: LL[0], max: LL[1], step: 0.01, def: 1, unit: 'm' }, { key: 'a', label: 'Release θ', min: AA[0], max: AA[1], step: 1, def: 30, unit: '°' }],
      measure: (v, R, noise) => rowOf(p, v.L, v.a, R, noise),
      readout: r => `L = ${r[0]} m, θ = ${r[1]}° → 10 swings in ${(10 * r[2]).toFixed(2)} s, <b>T = ${r[2]} s</b> (textbook ${f2(periodFormula(r[0]))} s)`,
      draw: (g, W, H, v, row, e) => {
        const T = periodTrue(p, v.L, v.a), t = e === undefined ? 0 : e * 2.6 * Math.min(1, 2.2 / T), ang = v.a * Math.cos(2 * Math.PI * t / T * (e === undefined ? 0 : 1));
        pend(g, W, H, v.L, ang, p.r); g.fillStyle = '#0d2b55'; g.font = '600 13px IBM Plex Mono, monospace';
        if (e !== undefined) g.fillText(e < 1 ? `⏱ ${(10 * T * e).toFixed(1)} s` : `⏱ 10 swings: ${(10 * row[2]).toFixed(2)} s`, 12, H - 12);
      }
    });
  }
  const SPEC = {
    toolId: 'gen-pendulum', nIn: 2, nHidden: NHID, minManual: 3, benchTitle: 'Bench — your pendulum',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 'T', label: 'Period T', unit: 's', range: () => [0.8, 3.4] }],
    features: { raw: { label: 'Length and angle', short: 'L, θ', f: x => [x[0], x[1]] } },
    cols: [{ h: 'L [m]', v: r => r[0], t: 'f' }, { h: 'θ [°]', v: r => r[1], t: 'f' }, { h: 'T [s]', v: r => r[2], t: 'g' }],
    csvHeader: ['length_m', 'angle_deg', 'period_s'], genRows, hiddenSet,
    refs: () => [{ name: 'Textbook formula 2π√(L/g)', f: x => [periodFormula(x[0])] }],
    intro: 'Everything in this stage runs in your browser. <b>1</b> time your pendulum at different lengths and release angles (at least three tests), <b>2</b> let the tool complete the dataset, <b>3</b> train the models and compare them with the textbook formula, <b>4</b> submit your best model.',
    genNote: `Generated rows are more timings of the same pendulum at random lengths (${LL[0]}–${LL[1]} m) and release angles (${AA[0]}–${AA[1]}°).`,
    bench
  };

  /* ---------- challenge: 100 clocks ---------- */
  function clocks(p, s) { const R = C.rng(`AIENG|pend|clocks|${p.seed}`); return Array.from({ length: s.clocks || 100 }, () => ({ T: C.roundTo(R.uniform(1.0, 2.6), 0.01), a: Math.round(R.uniform(10, 75)) })); }
  function choose(mode, p, c) {
    if (mode === 'conventional') return lengthFormula(c.T);
    if (mode === 'reference') return K.invert(L => periodTrue(p, L, c.a), LL[0], LL[1] + 0.5, c.T, { first: true, n: 60 });
    return K.invert(L => mode([L, c.a])[0], LL[0], LL[1], c.T, { first: true, n: 250 });
  }
  function run(p, s, mode) {
    const tr = { t: [], L: [], Lx: [], err: [], a: [], T: [] };
    clocks(p, s).forEach((c, i) => { const L = choose(mode, p, c), Lx = choose('reference', p, c), Tr = periodTrue(p, L, c.a); tr.t.push(i + 1); tr.L.push(L); tr.Lx.push(Lx); tr.err.push(Math.abs(Tr - c.T) / c.T * DAY / 60); tr.a.push(c.a); tr.T.push(c.T); });
    const n = tr.t.length, me = K.mean(tr.err);
    return { trace: tr, cost: me, metrics: { err: me, good: 100 * tr.err.filter(e => e <= 1).length / n, worst: Math.max(...tr.err) } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const T = periodTrue(p, tr.L[i], tr.a[i]), t = performance.now() / 1000;
    pend(ctx, W, H, tr.L[i], tr.a[i] * Math.cos(2 * Math.PI * t / T), p.r, { x: W * 0.35, sc: (H - 60) / (LL[1] + 0.5), color: tr.err[i] <= 1 ? '#0f7a55' : '#b8322a' });
    const cx = W * 0.75, cy = H / 2, R = Math.min(70, H / 2 - 20), drift = tr.err[i];
    ctx.strokeStyle = '#0d2b55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    for (let k = 0; k < 12; k++) { const q = k * Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx + 0.85 * R * Math.sin(q), cy - 0.85 * R * Math.cos(q)); ctx.lineTo(cx + R * Math.sin(q), cy - R * Math.cos(q)); ctx.stroke(); }
    const mAng = Math.min(drift, 60) / 60 * 2 * Math.PI; ctx.strokeStyle = '#b8322a'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 0.8 * R * Math.sin(mAng), cy - 0.8 * R * Math.cos(mAng)); ctx.stroke();
    ctx.strokeStyle = '#0d2b55'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 0.8 * R); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = '#0d2b55'; ctx.font = '600 13px IBM Plex Mono, monospace';
    ctx.fillText(`clock ${tr.t[i]} / ${tr.t.length} · needs T = ${tr.T[i]} s at ${tr.a[i]}° · L = ${tr.L[i].toFixed(3)} m`, 12, H - 12);
    ctx.fillStyle = drift <= 1 ? '#0f7a55' : '#b8322a'; ctx.fillText(`error ${drift.toFixed(1)} min/day`, cx - 60, cy + R + 18);
  }
  function playground(el, ctx) {
    const p = ctx.p;
    K.playground(el, ctx, {
      title: 'Design any clock', text: 'Choose the period the clock must have and how wide it swings. Your model and the textbook formula each choose a length; the real pendulum shows the timing error per day.',
      sliders: [{ key: 'T', label: 'Period T', min: 1, max: 2.6, step: 0.05, def: 2, unit: 's' }, { key: 'a', label: 'Swing θ', min: 5, max: 75, step: 1, def: 45, unit: '°' }],
      evaluate: (v, model) => {
        const c = { T: v.T, a: v.a }, Lm = choose(model, p, c), Lf = choose('conventional', p, c), em = Math.abs(periodTrue(p, Lm, v.a) - v.T) / v.T * DAY / 60, ef = Math.abs(periodTrue(p, Lf, v.a) - v.T) / v.T * DAY / 60;
        return { head: ['', 'length', 'real period', 'error'], rows: [['Your model', Lm.toFixed(3) + ' m', periodTrue(p, Lm, v.a).toFixed(4) + ' s', em.toFixed(1) + ' min/day'], ['Textbook formula', Lf.toFixed(3) + ' m', periodTrue(p, Lf, v.a).toFixed(4) + ' s', ef.toFixed(1) + ' min/day']],
          draw: (g, W, H, e) => { const t = e * 3; pend(g, W, H, Lf, v.a * Math.cos(2 * Math.PI * t / periodTrue(p, Lf, v.a)), p.r, { x: W * 0.3, sc: (H - 60) / (LL[1] + 0.5), color: '#9aa7b8' }); pend(g, W, H, Lm, v.a * Math.cos(2 * Math.PI * t / periodTrue(p, Lm, v.a)), p.r, { x: W * 0.7, sc: (H - 60) / (LL[1] + 0.5) }); g.fillStyle = '#0d2b55'; g.font = '11px IBM Plex Mono, monospace'; g.fillText('grey = textbook length · blue = your model', 10, H - 8); } };
      }
    });
  }

  root.TOOL = {
    id: 'gen-pendulum', surveyTopic: 'oscillations and the simple pendulum', configVersion: 1, courseLine: 'GENERAL ENGINEERING · PHYSICS I', title: 'Pendulum Clock Challenge', subtitle: 'Making a clock keep time when the textbook model is not enough',
    dept: 'FACULTY OF ENGINEERING · GENERAL ENGINEERING', assessment: 'Physics I Technical Assessment',
    cover1: 'covering the simple pendulum, the limits of the small-angle model,', cover2: 'and machine-learning models trained in the browser to design accurate clocks.',
    sketchLabel: 'PENDULUM CLOCK', sketchSVG, params, systemHTML, sheets: [sh1], weights: { ml: 25, sim: 25 },
    ml: K.mlBlock(SPEC, {
      title: 'Learning the real pendulum', toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split',
      predictors: [{ name: 'length_m', unit: 'm', desc: 'pendulum length' }, { name: 'angle_deg', unit: '°', desc: 'release angle' }], response: { name: 'period_s', unit: 's', desc: 'measured period' },
      explainHTML: () => 'The student timed the real pendulum at several lengths and release angles, completed the dataset and trained regression models of the period, compared with the small-angle textbook formula.'
    }),
    challenge: {
      title: 'Clock factory: 100 clocks', short: '100 clocks', convLabel: 'Textbook length g(T/2π)²', refLabel: 'Exact length (true physics)', indexLabel: 'Timekeeping Index', costLabel: 'mean timing error [min/day]', xlabel: 'clock',
      settings: [{ key: 'noise', label: 'Stopwatch noise (1σ)', unit: '%', default: 0.5, min: 0, max: 3, step: 0.25 }, { key: 'clocks', label: 'Clocks', unit: '', default: 100, min: 20, max: 200, step: 10 }],
      describe: (p, s) => `${s.clocks || 100} clocks are ordered, each with its own required period (1.0–2.6 s) and swing angle (10–75°). Only the length can be set. <b>Conventional</b>: the textbook length L = g(T/2π)². <b>ML</b>: the length at which your model predicts the required period. Each clock is scored by how many minutes per day it gains or loses. The Timekeeping Index shows how much of the textbook error your model removes (100 = perfect).`,
      run, draw, playground, sceneHeight: 260, animSeconds: 10, minIndex: 50,
      metrics: [{ key: 'err', label: 'Mean error', unit: 'min/day', d: 4 }, { key: 'good', label: 'Clocks within 1 min/day', unit: '%', d: 3 }, { key: 'worst', label: 'Worst clock', unit: 'min/day', d: 3 }],
      plots: [{ title: 'length [m] — exact vs chosen', series: [{ key: 'Lx', label: 'exact length', color: '#0d2b55' }, { key: 'L', label: 'chosen length', color: '#a8843a', dash: [4, 3] }] }, { title: 'timing error [min/day]', series: [{ key: 'err', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, run, periodTrue, SPEC }
  };
})(typeof window !== 'undefined' ? window : globalThis);
