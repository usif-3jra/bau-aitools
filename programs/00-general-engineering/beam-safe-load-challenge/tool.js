/* General Engineering — Statics / Mechanics of Materials — Beam Safe-Load Challenge (AI for Engineering v1.0, Y. Ajra)
   Sheet: simply supported beam formulas. Bench: a real steel beam whose bolted ends are partly fixed and whose bearing pads
   settle. The ML model learns the mid-span deflection from span and load; the challenge rates the safe load of 100 beams
   (deflection limit L/360) — textbook formula versus the trained model. */
(function (root) {
  'use strict';
  const C = root.Common, K = root.Kit, E = 210e9;
  const SECTIONS = [{ name: 'IPE 160', I: 8.69e-6, h: 0.16 }, { name: 'IPE 180', I: 13.17e-6, h: 0.18 }, { name: 'IPE 200', I: 19.43e-6, h: 0.2 }, { name: 'IPE 220', I: 27.72e-6, h: 0.22 }, { name: 'IPE 240', I: 38.92e-6, h: 0.24 }];
  const LR = [2, 7], PR = [2, 80], NHID = 300;
  const f2 = x => C.fmt(x, 4);

  function params(id) {
    const R = C.rng('AIENG|beam|' + id), s = R.pick(SECTIONS), p = { sec: s.name, I: s.I, h: s.h, c: R.uniform(0.25, 0.8), ks: R.uniform(2e6, 5e6) };
    p.L1 = R.pick([3, 3.5, 4, 4.5, 5, 5.5, 6]); p.P1 = R.pick([10, 15, 20, 25, 30]); p.seed = Math.floor(R() * 1e9); return p;
  }
  const EI = p => E * p.I;
  // real mid-span deflection [m]: end rotational springs (k_theta = c·EI) + elastic bearing pads (k_s each)
  function deflTrue(p, L, P) { const a = 1 / (1 + 2 / (p.c * L)); return P * L ** 3 / (48 * EI(p)) * (1 - 0.75 * a) + P / (2 * p.ks); }
  const deflSS = (p, L, P) => P * L ** 3 / (48 * EI(p));
  const loadSS = (p, L) => (L / 360) * 48 * EI(p) / L ** 3; // N
  const loadTrue = (p, L) => (L / 360) / deflTrue(p, L, 1);

  function rowOf(p, L, Pk, R, noise) { return [L, Pk, C.roundTo(1000 * deflTrue(p, L, Pk * 1000) * (1 + noise * R.normal()), 0.01)]; }
  function genRows(p, id, n, noise) { const out = []; for (let i = 0; i < n; i++) { const R = C.rng(`AIENG|beam|gen|${id}|${i}`); out.push(rowOf(p, C.roundTo(R.uniform(...LR), 0.1), C.roundTo(R.uniform(...PR), 0.5), R, noise)); } return out; }
  function hiddenSet(p, id, noise) { const out = []; for (let i = 0; i < NHID; i++) { const R = C.rng(`AIENG|beam|hidden|${id}|${i}`); out.push(rowOf(p, R.uniform(...LR), R.uniform(...PR), R, noise)); } return out; }

  const sh1 = {
    id: 'beam', title: 'Simply supported beam with a central load', short: 'δ, M, σ, safe load',
    lead: p => `Your beam is a steel ${p.sec} (E = 210 GPa, I = ${(p.I * 1e6).toFixed(2)}×10⁶ mm⁴, depth h = ${p.h * 1000} mm), spanning L = ${p.L1} m between two supports, with a point load P = ${p.P1} kN at mid-span. Use the textbook simply supported model and ignore self-weight.`,
    keys: [{ key: 'd', label: 'Mid-span deflection δ = PL³/(48EI)', unit: 'mm' }, { key: 'M', label: 'Maximum bending moment', unit: 'kN·m' }, { key: 's', label: 'Maximum bending stress', unit: 'MPa' }, { key: 'P', label: 'Largest load for δ ≤ L/360', unit: 'kN' }],
    answers: p => { const P = p.P1 * 1000, M = P * p.L1 / 4; return { d: 1000 * deflSS(p, p.L1, P), M: M / 1000, s: M * (p.h / 2) / p.I / 1e6, P: loadSS(p, p.L1) / 1000 }; },
    solution: p => { const a = sh1.answers(p); return `<p>δ = PL³/(48EI) = <b>${f2(a.d)} mm</b>; M = PL/4 = <b>${f2(a.M)} kN·m</b>; σ = M(h/2)/I = <b>${f2(a.s)} MPa</b>; P = (L/360)·48EI/L³ = <b>${f2(a.P)} kN</b>.</p>`; }
  };

  function sketchSVG(col) {
    return `<g fill="none" stroke="${col}" stroke-width="1.6"><path d="M40 200 Q210 250 380 200"/><path d="M40 186 Q210 236 380 186"/><path d="M40 200 l-14 26 h28 z M380 200 l-14 26 h28 z"/><path d="M20 232 H80 M360 232 H400"/>
      <path d="M210 110 V214 M200 196 l10 18 l10 -18"/><path d="M40 160 H380" stroke-dasharray="5 5"/></g><g font-family="IBM Plex Mono,monospace" font-size="13" fill="${col}" text-anchor="middle"><text x="210" y="100">P</text><text x="210" y="290">how much load is safe?</text><text x="300" y="152">L/360 limit</text></g>`;
  }
  function systemHTML(p) {
    return `<p class="lead">The textbook treats your beam as simply supported. In the real frame its bolted ends are partly fixed, which makes it stiffer, and its bearing pads compress, which makes it softer. Which effect wins depends on the span. You will load the real beam, let a model learn its deflection, and then rate the safe load of 100 beams.</p>
      <table class="spec"><tr><th>ITEM</th><th>YOUR BEAM</th></tr><tr><td>Section</td><td>${p.sec}, steel E = 210 GPa</td></tr><tr><td>Span L</td><td>${LR[0]} … ${LR[1]} m</td></tr><tr><td>Mid-span load P</td><td>${PR[0]} … ${PR[1]} kN</td></tr>
      <tr><td>Measured</td><td>mid-span deflection δ (dial gauge, 0.01 mm)</td></tr><tr><td>Model input → output</td><td class="mono">L, P → δ</td></tr><tr><td>Serviceability limit</td><td>δ ≤ L/360</td></tr></table>`;
  }
  function beamScene(g, W, H, L, P, dmm, o = {}) {
    const x0 = 40, x1 = W - 40, y0 = H * 0.42, lim = L / 360 * 1000, k = 40 / Math.max(lim, 1), dpx = Math.min(80, dmm * k);
    g.strokeStyle = '#c9d3e1'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x0, y0 + 40 + 10); g.lineTo(x1, y0 + 40 + 10); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#8796a8'; g.font = '10.5px IBM Plex Mono, monospace'; g.fillText(`L/360 = ${lim.toFixed(1)} mm`, x1 - 120, y0 + 64);
    g.strokeStyle = o.color || '#0d2b55'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, x = x0 + (x1 - x0) * u, y = y0 + dpx * Math.sin(Math.PI * u) ** 1.6; g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); g.lineWidth = 1.4;
    g.strokeStyle = '#0d2b55'; [x0, x1].forEach(x => { g.beginPath(); g.moveTo(x, y0 + 4); g.lineTo(x - 12, y0 + 26); g.lineTo(x + 12, y0 + 26); g.closePath(); g.stroke(); });
    const xm = (x0 + x1) / 2, ah = 20 + Math.min(50, P / PR[1] * 50); g.strokeStyle = '#b8322a'; g.lineWidth = 2; g.beginPath(); g.moveTo(xm, y0 + dpx - 8 - ah); g.lineTo(xm, y0 + dpx - 8); g.moveTo(xm - 7, y0 + dpx - 18); g.lineTo(xm, y0 + dpx - 8); g.lineTo(xm + 7, y0 + dpx - 18); g.stroke(); g.lineWidth = 1;
    g.fillStyle = '#0d2b55'; g.font = '600 12.5px IBM Plex Mono, monospace'; g.fillText(`P = ${P.toFixed(1)} kN`, xm + 10, y0 + dpx - 24 - ah / 2); g.fillText(`L = ${L.toFixed(2)} m`, xm - 40, y0 + 46 + dpx * 0.3 + 40);
    if (o.text) g.fillText(o.text, 12, H - 10);
  }
  function bench(el, ctx) {
    const p = ctx.p;
    K.bench(el, ctx, {
      tag: 'beam', height: 240, animMs: 1300,
      text: `Your ${p.sec} beam in the test frame. Set the span and the load, press RUN TEST and read the dial gauge under mid-span.`,
      sliders: [{ key: 'L', label: 'Span L', min: LR[0], max: LR[1], step: 0.1, def: 4, unit: 'm' }, { key: 'P', label: 'Load P', min: PR[0], max: PR[1], step: 0.5, def: 20, unit: 'kN' }],
      measure: (v, R, noise) => rowOf(p, v.L, v.P, R, noise),
      readout: r => `L = ${r[0]} m, P = ${r[1]} kN → <b>δ = ${r[2]} mm</b> (simply supported formula ${f2(1000 * deflSS(p, r[0], r[1] * 1000))} mm)`,
      draw: (g, W, H, v, row, e) => { const P = (e ?? 0) * v.P, d = e === undefined ? 0 : e < 1 ? 1000 * deflTrue(p, v.L, P * 1000) : row[2]; beamScene(g, W, H, v.L, P, d, { text: e === undefined ? 'dial gauge: 0.00 mm' : `dial gauge: ${d.toFixed(2)} mm` }); }
    });
  }
  const SPEC = {
    toolId: 'gen-beam', nIn: 2, nHidden: NHID, minManual: 3, benchTitle: 'Bench — your beam',
    models: ['linear', 'knn', 'tree', 'forest', 'nn'], allModelsChecked: true,
    targets: [{ key: 'd', label: 'Mid-span deflection δ', unit: 'mm', range: p => [0, 1000 * deflTrue(p, LR[1], PR[1] * 1000) * 0.6] }],
    features: { raw: { label: 'Span and load', short: 'L, P', f: x => [x[0], x[1]] } },
    cols: [{ h: 'L [m]', v: r => r[0], t: 'f' }, { h: 'P [kN]', v: r => r[1], t: 'f' }, { h: 'δ [mm]', v: r => r[2], t: 'g' }],
    csvHeader: ['span_m', 'load_kN', 'deflection_mm'], genRows, hiddenSet,
    refs: p => [{ name: 'Textbook formula PL³/(48EI)', f: x => [1000 * deflSS(p, x[0], x[1] * 1000)] }],
    intro: 'Everything in this stage runs in your browser. <b>1</b> load your beam at different spans and loads (at least three tests), <b>2</b> let the tool complete the dataset, <b>3</b> train the models and compare them with the textbook formula, <b>4</b> submit your best model.',
    genNote: `Generated rows are more load tests of the same beam and supports at random spans (${LR[0]}–${LR[1]} m) and loads (${PR[0]}–${PR[1]} kN).`,
    bench
  };

  /* ---------- challenge: rate 100 beams ---------- */
  function beams(p, s) { const R = C.rng(`AIENG|beam|batch|${p.seed}`); return Array.from({ length: s.beams || 100 }, () => C.roundTo(R.uniform(2.5, 6.8), 0.05)); }
  function rate(mode, p, L) {
    if (mode === 'conventional') return loadSS(p, L) / 1000;
    if (mode === 'reference') return loadTrue(p, L) / 1000;
    return K.invert(P => mode([L, P])[0], PR[0], PR[1], L / 360 * 1000, { first: true, n: 300 });
  }
  function run(p, s, mode) {
    const tr = { t: [], P: [], Px: [], err: [], L: [] };
    beams(p, s).forEach((L, i) => { const P = rate(mode, p, L), Px = rate('reference', p, L); tr.t.push(i + 1); tr.P.push(P); tr.Px.push(Px); tr.err.push(100 * Math.abs(P - Px) / Px); tr.L.push(L); });
    const n = tr.t.length, me = K.mean(tr.err);
    return { trace: tr, cost: me, metrics: { err: me, unsafe: 100 * tr.P.filter((P, i) => P > 1.02 * tr.Px[i]).length / n, waste: K.mean(tr.P.map((P, i) => Math.max(0, 100 * (tr.Px[i] - P) / tr.Px[i]))), worst: Math.max(...tr.err) } };
  }
  function draw(ctx, W, H, p, tr, i) {
    const d = 1000 * deflTrue(p, tr.L[i], tr.P[i] * 1000), lim = tr.L[i] / 360 * 1000, over = d > lim * 1.02;
    beamScene(ctx, W, H, tr.L[i], tr.P[i], d, { color: over ? '#b8322a' : '#0f7a55', text: `beam ${tr.t[i]} / ${tr.t.length} · rated ${tr.P[i].toFixed(1)} kN (exact ${tr.Px[i].toFixed(1)} kN) · δ = ${d.toFixed(1)} mm ${over ? '> limit: UNSAFE' : '≤ limit'}` });
  }
  function playground(el, ctx) {
    const p = ctx.p;
    K.playground(el, ctx, {
      title: 'Rate any beam', text: 'Choose a span and the deflection limit. Your model and the textbook formula each give the safe load; the real beam shows what happens at that load.',
      sliders: [{ key: 'L', label: 'Span L', min: 2.5, max: 6.8, step: 0.1, def: 4, unit: 'm' }, { key: 'k', label: 'Limit L /', min: 250, max: 500, step: 10, def: 360 }],
      evaluate: (v, model) => {
        const lim = v.L / v.k * 1000, Pm = K.invert(P => model([v.L, P])[0], PR[0], PR[1], lim, { first: true, n: 300 }), Pf = lim / 1000 * 48 * EI(p) / v.L ** 3 / 1000, Px = lim / 1000 / deflTrue(p, v.L, 1) / 1000;
        const dm = 1000 * deflTrue(p, v.L, Pm * 1000), df = 1000 * deflTrue(p, v.L, Pf * 1000);
        return { head: ['', 'safe load', 'real δ', 'vs limit ' + lim.toFixed(1) + ' mm'], rows: [['Your model', Pm.toFixed(1) + ' kN', dm.toFixed(2) + ' mm', dm > lim * 1.02 ? 'UNSAFE' : 'ok'], ['Textbook formula', Pf.toFixed(1) + ' kN', df.toFixed(2) + ' mm', df > lim * 1.02 ? 'UNSAFE' : 'ok'], ['Exact', Px.toFixed(1) + ' kN', lim.toFixed(2) + ' mm', '—']],
          draw: (g, W, H, e) => beamScene(g, W, H, v.L, e * Pm, e * dm, { color: dm > lim * 1.02 ? '#b8322a' : '#0f7a55', text: 'your model\'s load on the real beam' }) };
      }
    });
  }

  root.TOOL = {
    id: 'gen-beam', surveyTopic: 'beam deflection and safe loads', configVersion: 1, courseLine: 'GENERAL ENGINEERING · STATICS AND MECHANICS OF MATERIALS', title: 'Beam Safe-Load Challenge', subtitle: 'Rating real beams when the supports are not ideal',
    dept: 'FACULTY OF ENGINEERING · GENERAL ENGINEERING', assessment: 'Mechanics of Materials Technical Assessment',
    cover1: 'covering beam deflection, bending stress and serviceability limits,', cover2: 'and machine-learning models trained in the browser to rate real beams.',
    sketchLabel: 'LOADED BEAM', sketchSVG, params, systemHTML, sheets: [sh1], weights: { ml: 25, sim: 25 },
    ml: K.mlBlock(SPEC, {
      title: 'Learning the real beam', toolText: 'Trained in the browser (AI-for-Engineering ML library): linear regression, k-NN, decision tree, random forest, neural network; 80/20 split',
      predictors: [{ name: 'span_m', unit: 'm', desc: 'span' }, { name: 'load_kN', unit: 'kN', desc: 'mid-span load' }], response: { name: 'deflection_mm', unit: 'mm', desc: 'mid-span deflection' },
      explainHTML: () => 'The student load-tested the real beam at several spans and loads, completed the dataset and trained regression models of the deflection, compared with the simply supported textbook formula.'
    }),
    challenge: {
      title: 'Inspection: rate 100 beams', short: '100 beams', convLabel: 'Textbook formula (simply supported)', refLabel: 'Exact rating (true beam)', indexLabel: 'Rating Index', costLabel: 'mean rating error [%]', xlabel: 'beam',
      settings: [{ key: 'noise', label: 'Dial-gauge noise (1σ)', unit: '%', default: 1, min: 0, max: 5, step: 0.5 }, { key: 'beams', label: 'Beams', unit: '', default: 100, min: 20, max: 200, step: 10 }],
      describe: (p, s) => `${s.beams || 100} beams of your section, on the same kind of supports, have different spans (2.5–6.8 m). For each one you must give the largest mid-span load that keeps the deflection within L/360. <b>Conventional</b>: the simply supported formula. <b>ML</b>: the load at which your model predicts δ = L/360. Too high a rating is unsafe; too low wastes steel. The Rating Index shows how much of the textbook error your model removes (100 = perfect).`,
      run, draw, playground, sceneHeight: 230, animSeconds: 10, minIndex: 40,
      metrics: [{ key: 'err', label: 'Mean rating error', unit: '%', d: 4 }, { key: 'unsafe', label: 'Unsafe ratings', unit: '%', d: 3 }, { key: 'waste', label: 'Capacity wasted', unit: '%', d: 3 }, { key: 'worst', label: 'Worst error', unit: '%', d: 3 }],
      plots: [{ title: 'safe load [kN] — exact vs rated', series: [{ key: 'Px', label: 'exact', color: '#0d2b55' }, { key: 'P', label: 'rated', color: '#a8843a', dash: [4, 3] }] }, { title: 'rating error [%]', series: [{ key: 'err', label: 'error', color: '#b8322a' }] }]
    },
    _internal: { genRows, hiddenSet, run, deflTrue, SPEC }
  };
})(typeof window !== 'undefined' ? window : globalThis);
