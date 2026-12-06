/* General Engineering — Engineering Statistics & Quality — Tool-Wear Quality Challenge (AI for Engineering v1.0, Y. Ajra)
   Sheet: sample statistics and process capability of the first parts. Bench: a CNC lathe whose tool wears, so the shaft
   diameter drifts upward with the number of parts — faster at high cutting speed. The ML model learns the deviation from
   cutting speed and part count; the challenge plans tool changes for 100 jobs — handbook Taylor tool life versus the model. */
(function (root) {
  'use strict';
  const C = root.Common, K = root.Kit;
  const VR = [150, 250], NR = [0, 1500], NHID = 300, GUARD = 15, USL = 20, CH = 500, NH = 0.25, KT = 20, SCRAP = 2, TOOL = 25;
  const f2 = x => C.fmt(x, 4);
  const tc = v => KT / v;                                    // cutting time per part [min]
  const lifeH = v => Math.pow(CH / v, 1 / NH) / tc(v);       // handbook tool life [parts]

  function params(id) {
    const R = C.rng('AIENG|wear|' + id), p = { nr: R() < 0.5 ? R.uniform(0.18, 0.22) : R.uniform(0.28, 0.33), d0: R.uniform(0.5, 3), th: R.uniform(2, 4), sp: R.pick([2.5, 3, 3.5, 4]) };
    p.Cr = 200 * Math.pow(R.uniform(0.55, 0.85) * lifeH(200) * tc(200), p.nr); // the real tool lasts 55–85 % of the handbook life at 200 m/min
    p.x = Array.from({ length: 6 }, () => C.roundTo(p.d0 + p.sp * R.normal(), 0.1)); // first six parts, deviation from Ø25.000 mm [µm]
    p.seed = Math.floor(R() * 1e9); return p;
  }
  const life = (p, v) => Math.pow(p.Cr / v, 1 / p.nr) / tc(v);
  // mean deviation [µm] of the n-th part at cutting speed v: offset + thermal growth + tool wear (accelerating)
  function devTrue(p, v, n) { const w = n / life(p, v), A = GUARD - p.d0 - p.th; return p.d0 + p.th * (1 - Math.exp(-n / 40)) + A * (0.6 * w + 0.4 * w * w); }
  const devHandbook = (v, n) => GUARD * n / lifeH(v);

  function rowOf(p, v, n, R, noise) { return [v, n, C.roundTo(devTrue(p, v, n) + 100 * noise * R.normal(), 0.1)]; }
  function genRows(p, id, n, noise) { const out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|wear|gen|${id}|${i}`); out.push(rowOf(p, Math.round(R.uniform(...VR)), Math.round(R.uniform(...NR)), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|wear|hidden|${id}|${i}`); out.push(rowOf(p, R.uniform(...VR), R.uniform(...NR), R, noise)); } return out; }

  const stats = x => { const n = x.length, m = x.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); return { m, s }; };
  const sh1 = {
    id: 'spc', title: 'Statistics of the first parts', short: 'mean, s, UCL, Cp',
    lead: p => `A new tool turns shafts of nominal diameter Ø25.000 mm with tolerance ±0.020 mm (±20 µm). The deviations of the first six parts from nominal, in µm, are: <b class="mono">${p.x.join(' · ')}</b>.`,
    keys: [{ key: 'm', label: 'Sample mean x̄', unit: 'µm' }, { key: 's', label: 'Sample standard deviation s (n − 1)', unit: 'µm' }, { key: 'U', label: 'Upper control limit x̄ + 3s', unit: 'µm' }, { key: 'Cp', label: 'Process capability Cp = (USL − LSL)/(6s)', unit: '—' }],
    answers: p => { const q = stats(p.x); return { m: q.m, s: q.s, U: q.m + 3 * q.s, Cp: 40 / (6 * q.s) }; },
    solution: p => { const a = sh1.answers(p); return `<p>x̄ = Σx/6 = <b>${f2(a.m)} µm</b>; s = √[Σ(x − x̄)²/5] = <b>${f2(a.s)} µm</b>; UCL = x̄ + 3s = <b>${f2(a.U)} µm</b>; Cp = 40/(6s) = <b>${f2(a.Cp)}</b>.</p>`; }
  };

  function sketchSVG(col) {
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><path d="M40 300 H390 M40 300 V80"/><path d="M40 130 H390" stroke-dasharray="7 5"/><path d="M40 160 H390" stroke-dasharray="3 4"/>
      <path d="M60 268 L100 262 L140 255 L180 246 L220 232 L260 212 L300 186 L340 150"/><path d="M300 90 V300"/></g><g fill="${col}">${[[60, 268], [100, 262], [140, 255], [180, 246], [220, 232], [260, 212], [300, 186], [340, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/>`).join('')}</g>
      <g font-family="IBM Plex Mono,monospace" font-size="12.5" fill="${col}"><text x="320" y="124">USL</text><text x="320" y="176">guard</text><text x="226" y="84">change tool?</text><text x="250" y="325" text-anchor="middle">parts made →</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">As the cutting tool wears, every new shaft comes out slightly larger. The handbook (Taylor tool life, C = ${CH}, n = ${NH}) says when to change the tool, but your machine, tool and material differ, and wear speeds up near the end of the tool's life. You will measure parts, let a model learn the drift, and then plan the tool changes of 100 jobs.</p>
      <table class="spec"><tr><th>ITEM</th><th>YOUR LATHE</th></tr><tr><td>Part</td><td>shaft Ø25.000 ± 0.020 mm</td></tr><tr><td>Cutting speed v</td><td>${VR[0]} … ${VR[1]} m/min</td></tr><tr><td>Parts since tool change n</td><td>${NR[0]} … ${NR[1]}</td></tr>
      <tr><td>Measured</td><td>diameter deviation of part n (µm, gauge 0.1 µm)</td></tr><tr><td>Model input → output</td><td class="mono">v, n → deviation</td></tr><tr><td>Tool-change rule</td><td>change before the deviation reaches the ${GUARD} µm guard band</td></tr></table>`;
  }
  function chart(g, W, H, p, v, nmax, o = {}) {
    const P = { l: 46, r: 14, t: 18, b: 30 }, w = W - P.l - P.r, h = H - P.t - P.b, ymax = 30, X = n => P.l + n / nmax * w, Y = d => P.t + h - Math.max(-5, Math.min(ymax, d)) / ymax * h;
    g.strokeStyle = '#c9d3e1'; g.fillStyle = '#556'; g.font = '10.5px IBM Plex Mono, monospace';
    for (let d = 0; d <= ymax; d += 10) { g.beginPath(); g.moveTo(P.l, Y(d)); g.lineTo(P.l + w, Y(d)); g.stroke(); g.fillText(d + ' µm', 4, Y(d) + 3); }
    for (let k = 0; k <= 4; k++) g.fillText(String(Math.round(nmax * k / 4)), X(nmax * k / 4) - 8, P.t + h + 14); g.fillText('parts →', P.l + w - 50, P.t + h + 27);
    g.strokeStyle = '#b8322a'; g.beginPath(); g.moveTo(P.l, Y(USL)); g.lineTo(P.l + w, Y(USL)); g.stroke(); g.fillStyle = '#b8322a'; g.fillText('USL', P.l + w - 30, Y(USL) - 3);
    g.setLineDash([5, 4]); g.strokeStyle = '#a8843a'; g.beginPath(); g.moveTo(P.l, Y(GUARD)); g.lineTo(P.l + w, Y(GUARD)); g.stroke(); g.setLineDash([]); g.fillStyle = '#a8843a'; g.fillText('guard', P.l + w - 42, Y(GUARD) - 3);
    const upto = o.upto ?? nmax, step = Math.max(1, Math.round(nmax / 60));
    for (let n = 0; n <= upto; n += step) { const d = devTrue(p, v, n) + (o.R ? 0.8 * o.R.normal() : 0); g.fillStyle = d > GUARD ? '#b8322a' : '#0b6bd3'; g.beginPath(); g.arc(X(n), Y(d), 2.4, 0, 7); g.fill(); }
    (o.marks || []).forEach(m => { g.strokeStyle = m.color; g.setLineDash(m.dash || []); g.beginPath(); g.moveTo(X(m.n), P.t); g.lineTo(X(m.n), P.t + h); g.stroke(); g.setLineDash([]); g.fillStyle = m.color; g.fillText(m.label, X(m.n) + 4, P.t + 12 + (m.dy || 0)); });
  }
  function bench(el, ctx) {
    const p = ctx.p;
    K.bench(el, ctx, {
      tag: 'wear', height: 240, animMs: 1500,
      text: 'Your lathe with a fresh tool. Choose the cutting speed and how many parts to make, press RUN TEST and measure the last part.',
      sliders: [{ key: 'v', label: 'Speed v', min: VR[0], max: VR[1], step: 5, def: 200, unit: 'm/min' }, { key: 'n', label: 'Parts n', min: NR[0], max: NR[1], step: 10, def: 300 }],
      measure: (v, R, noise) => rowOf(p, v.v, v.n, R, noise),
      readout: r => `v = ${r[0]} m/min, part no. ${r[1]} → <b>deviation ${r[2]} µm</b> (handbook wear model ${f2(devHandbook(r[0], r[1]))} µm)`,
      draw: (g, W, H, v, row, e) => chart(g, W, H, p, v.v, NR[1], { upto: e === undefined ? -1 : e * v.n, R: C.rng('wearbench' + v.v), marks: e !== undefined ? [{ n: v.n * e, color: '#0d2b55', label: 'part ' + Math.round(v.n * e) }] : [] })
    });
  }
  const SPEC = {
    toolId: 'gen-wear', nIn: 2, nHidden: NHID, minManual: 3, benchTitle: 'Bench — your lathe',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 'dev', label: 'Diameter deviation', unit: 'µm', range: () => [0, 60] }],
    features: { raw: { label: 'Speed and part count', short: 'v, n', f: x => [x[0], x[1]] } },
    cols: [{ h: 'v [m/min]', v: r => r[0], t: 'f' }, { h: 'n [parts]', v: r => r[1], t: 'f' }, { h: 'deviation [µm]', v: r => r[2], t: 'g' }],
    csvHeader: ['speed_m_min', 'part_no', 'deviation_um'], genRows, hiddenSet,
    refs: () => [{ name: 'Handbook wear model (Taylor, linear wear)', f: x => [devHandbook(x[0], x[1])] }],
    intro: 'Everything in this stage runs in your browser. <b>1</b> run your lathe at different speeds and part counts and measure the parts (at least three tests), <b>2</b> let the tool complete the dataset, <b>3</b> train the models and compare them with the handbook model, <b>4</b> submit your best model.',
    genNote: `Generated rows are more measured parts from the same lathe and tool type at random speeds (${VR[0]}–${VR[1]} m/min) and part counts (0–${NR[1]}).`,
    bench
  };

  /* ---------- challenge: plan 100 tool changes ---------- */
  function jobs(p, s) { const R = C.rng(`AIENG|wear|jobs|${p.seed}`); return Array.from({ length: s.jobs || 100 }, () => Math.round(R.uniform(160, 245))); }
  function plan(mode, p, v) {
    if (mode === 'conventional') return Math.floor(lifeH(v));
    if (mode === 'reference') return Math.floor(K.invert(n => devTrue(p, v, n), 0, 3000, GUARD, { first: true, n: 300 }));
    return Math.floor(K.invert(n => mode([v, n])[0], 0, NR[1], GUARD, { first: true, n: 250 }));
  }
  function run(p, s, mode) {
    const tr = { t: [], N: [], Nx: [], cost: [], v: [], err: [] };
    jobs(p, s).forEach((v, i) => { const N = plan(mode, p, v), Nx = plan('reference', p, v), c = N > Nx ? SCRAP * (N - Nx) : TOOL * (Nx - N) / Nx; tr.t.push(i + 1); tr.N.push(N); tr.Nx.push(Nx); tr.cost.push(c); tr.v.push(v); tr.err.push(N - Nx); });
    const n = tr.t.length, mc = K.mean(tr.cost);
    return { trace: tr, cost: mc, metrics: { cost: mc, parts: K.mean(tr.err.map(Math.abs)), rework: 100 * tr.err.filter(e => e > 0).length / n, total: mc * n } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const nmax = Math.max(tr.N[i], tr.Nx[i]) * 1.25;
    chart(ctx, W, H - 22, p, tr.v[i], nmax, { upto: tr.N[i], marks: [{ n: tr.Nx[i], color: '#0f7a55', label: 'exact change', dash: [4, 3] }, { n: tr.N[i], color: tr.err[i] > 0 ? '#b8322a' : '#0d2b55', label: 'tool changed', dy: 14 }] });
    ctx.fillStyle = '#0d2b55'; ctx.font = '600 12.5px IBM Plex Mono, monospace';
    ctx.fillText(`job ${tr.t[i]} / ${tr.t.length} · v = ${tr.v[i]} m/min · changed after ${tr.N[i]} parts (exact ${tr.Nx[i]}) · cost $${tr.cost[i].toFixed(2)}`, 12, H - 6);
  }
  function playground(el, ctx) {
    const p = ctx.p;
    K.playground(el, ctx, {
      title: 'Plan any job', text: 'Choose a cutting speed. Your model and the handbook each say when to change the tool; the control chart shows the real parts.',
      sliders: [{ key: 'v', label: 'Speed v', min: 160, max: 245, step: 5, def: 200, unit: 'm/min' }],
      evaluate: (v, model) => {
        const Nm = plan(model, p, v.v), Nh = plan('conventional', p, v.v), Nx = plan('reference', p, v.v), c = N => N > Nx ? `$${(SCRAP * (N - Nx)).toFixed(0)} rework` : `$${(TOOL * (Nx - N) / Nx).toFixed(2)} tool waste`;
        return { head: ['', 'change after', 'vs exact', 'cost'], rows: [['Your model', Nm + ' parts', (Nm - Nx >= 0 ? '+' : '') + (Nm - Nx), c(Nm)], ['Handbook', Nh + ' parts', (Nh - Nx >= 0 ? '+' : '') + (Nh - Nx), c(Nh)], ['Exact', Nx + ' parts', '0', '$0']],
          draw: (g, W, H, e) => chart(g, W, H, p, v.v, Math.max(Nm, Nh, Nx) * 1.2, { upto: e * Math.max(Nm, Nh), marks: [{ n: Nx, color: '#0f7a55', label: 'exact', dash: [4, 3] }, { n: Nm, color: '#0b6bd3', label: 'model', dy: 14 }, { n: Nh, color: '#8796a8', label: 'handbook', dy: 28 }] }) };
      }
    });
  }

  root.TOOL = {
    id: 'gen-wear', surveyTopic: 'statistical quality control', configVersion: 1, courseLine: 'GENERAL ENGINEERING · ENGINEERING STATISTICS AND QUALITY', title: 'Tool-Wear Quality Challenge', subtitle: 'Planning tool changes before parts drift out of tolerance',
    dept: 'FACULTY OF ENGINEERING · GENERAL ENGINEERING', assessment: 'Engineering Statistics Technical Assessment',
    cover1: 'covering sample statistics, control limits and process capability,', cover2: 'and machine-learning models trained in the browser to predict tool wear.',
    sketchLabel: 'CONTROL CHART', sketchSVG, params, systemHTML, sheets: [sh1], weights: { ml: 25, sim: 25 },
    ml: K.mlBlock(SPEC, {
      title: 'Learning the real tool wear', toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split',
      predictors: [{ name: 'speed_m_min', unit: 'm/min', desc: 'cutting speed' }, { name: 'part_no', unit: '', desc: 'parts since tool change' }], response: { name: 'deviation_um', unit: 'µm', desc: 'diameter deviation' },
      explainHTML: () => 'The student measured parts from the lathe at several cutting speeds and part counts, completed the dataset and trained regression models of the diameter drift, compared with the handbook Taylor wear model.'
    }),
    challenge: {
      title: 'Production plan: 100 jobs', short: '100 jobs', convLabel: 'Handbook tool life (Taylor)', refLabel: 'Exact change point', indexLabel: 'Quality Index', costLabel: 'mean cost per job [$]', xlabel: 'job',
      settings: [{ key: 'noise', label: 'Measurement scatter (1σ)', unit: 'µm', default: 1, min: 0, max: 3, step: 0.5 }, { key: 'jobs', label: 'Jobs', unit: '', default: 100, min: 20, max: 200, step: 10 }],
      describe: (p, s) => `${s.jobs || 100} jobs run at different cutting speeds (160–245 m/min). For each job you decide after how many parts the tool is changed. Changing too late makes parts beyond the ${GUARD} µm guard band, which must be reworked ($${SCRAP} each); changing too early wastes tool life (up to $${TOOL} per tool). <b>Conventional</b>: the handbook Taylor tool life. <b>ML</b>: the part at which your model predicts the deviation reaches ${GUARD} µm. The Quality Index shows how much of the handbook cost your model saves (100 = perfect).`,
      run, draw, playground, sceneHeight: 250, animSeconds: 10, minIndex: 50,
      metrics: [{ key: 'cost', label: 'Mean cost per job', unit: '$', d: 4 }, { key: 'parts', label: 'Mean error', unit: 'parts', d: 3 }, { key: 'rework', label: 'Jobs with rework', unit: '%', d: 3 }, { key: 'total', label: 'Total cost', unit: '$', d: 4 }],
      plots: [{ title: 'tool change [parts] — exact vs planned', series: [{ key: 'Nx', label: 'exact', color: '#0d2b55' }, { key: 'N', label: 'planned', color: '#a8843a', dash: [4, 3] }] }, { title: 'cost per job [$]', series: [{ key: 'cost', label: 'cost', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, run, devTrue, SPEC }
  };
})(typeof window !== 'undefined' ? window : globalThis);
