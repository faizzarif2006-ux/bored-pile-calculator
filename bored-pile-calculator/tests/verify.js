/* Independent check of the calculation engine against hand calculations.
   Run with Node.js from the project folder:   node tests/verify.js            */
require('../js/engine.js');
require('../js/examples.js');
const E = globalThis.PileEngine, X = globalThis.PileExamples, PI = Math.PI;
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${info ? ': ' + info : ''}`); };
const near = (name, got, want, tol = 1e-6) => ok(name, got !== null && Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${got?.toFixed?.(3)} (expected ${want.toFixed(3)})`);
const base = o => ({ soilMode: 'uniform', L: '', baseOn: true, load: { P: 1 }, fos: { type: 'global', F: 2.5, Fs: 2, Fb: 3 },
  search: { Lmin: 1, Lmax: 30, step: 0.01, basis: 'working', Qt: 1 }, uniform: { type: 'Sand', depth: 30 },
  mey: { fsMax: 200 }, alp: { topEx: 1.5, botExD: 1, ncMode: 'table' }, layers: [], ...o });

console.log('--- Built-in examples');
{ const r = E.compute(X.meyerhof), Qs = PI * 0.9 * [[6, 4], [15, 6], [28, 6], [45, 8]].reduce((a, [N, h]) => a + 2 * N * h, 0);
  near('Meyerhof example Qs (fs = 2N)', r.Qs, Qs); near('Meyerhof example Qallow = Qs/2.0 (base off)', r.Qallow, Qs / 2); ok('Meyerhof example PASS', r.status === 'PASS'); }
{ const pa = 101.325, a = c => c / pa <= 1.5 ? 0.55 : 0.55 - 0.1 * (c / pa - 1.5);
  const Qs = PI * [[40, 1.5], [75, 6], [110, 7], [190, 5]].reduce((s, [c, h]) => s + a(c) * c * h, 0), r = E.compute(X.alpha);
  near('Alpha example Qs', r.Qs, Qs); ok('Alpha example PASS', r.status === 'PASS'); }

console.log('--- Meyerhof slide (D 0.8, N 30/45, Ks 2, Kb 40)');
{ const m = o => base({ method: 'meyerhof', D: 0.8, load: { P: 1500 }, uniform: { type: 'Sand', depth: 30, N: 30, Nb: 45 }, mey: { Ks: 2, Kb: 40, fsMax: 200 }, ...o });
  const c = 60 * PI * 0.8, Qb = 1800 * PI * 0.64 / 4;
  near('Ultimate L (hand 3.947 -> 3.95)', E.search(m({ search: { Lmin: 1, Lmax: 30, step: 0.01, basis: 'ultimate', Qt: 1500 } })).L, Math.ceil((1500 - Qb) / c * 100) / 100);
  near('Global FOS 2.5 L (hand 18.87)', E.search(m({})).L, Math.ceil((3750 - Qb) / c * 100) / 100);
  near('Separate FOS 2/3 L (hand 15.89)', E.search(m({ fos: { type: 'separate', Fs: 2, Fb: 3 } })).L, Math.ceil(2 * (1500 - Qb / 3) / c * 100) / 100); }

console.log('--- Reese & O\'Neill slide (D 0.8, Cu 100)');
{ const a = o => base({ method: 'alpha', D: 0.8, uniform: { type: 'Clay', depth: 30, cu: 100, cub: 100 }, ...o });
  const c = 55 * PI * 0.8, Qb9 = 900 * PI * 0.64 / 4, Nc = 1.33 * (Math.log(250) + 1);
  near('Slide Nc formula, ultimate 1200 kN (hand 7.71)', E.search(a({ alp: { topEx: 1.5, botExD: 1, ncMode: 'depth' }, search: { Lmin: 1, Lmax: 30, step: 0.01, basis: 'ultimate', Qt: 1200 } })).L, Math.ceil((2.3 + (1200 - Qb9) / c) * 100) / 100);
  near('O\'Neill & Reese Nc* for Cu 100 (table 8.67)', E.compute(a({}), 10).base.Nc, Nc);
  near('Ultimate search needs no W or FOS', E.search(a({ load: { P: '' }, fos: { type: 'global', F: '' }, alp: { topEx: 1.5, botExD: 1, ncMode: 'depth' }, search: { Lmin: 1, Lmax: 30, step: 0.01, basis: 'ultimate', Qt: 1200 } })).L, 7.71); }

console.log('--- Practice questions');
{ near('Clay Q3 (alpha reduces, separate FOS) 14.99', E.search(base({ method: 'alpha', D: 1.2, load: { P: 3000 }, fos: { type: 'separate', Fs: 2, Fb: 3 }, uniform: { type: 'Clay', depth: 30, cu: 200, cub: 200 } })).L, 14.99);
  near('SPT Q4 (base ignored, no Kb/Nb given) 24.49', E.search(base({ method: 'meyerhof', D: 0.75, baseOn: false, load: { P: 1500 }, fos: { type: 'lesser', Fs: 1.5, Fb: 3, F: 2 }, uniform: { type: 'Silty sand', depth: 30, N: 20, Nb: '' }, mey: { Ks: 2.6, Kb: '', fsMax: 200 } })).L, 24.49); }

console.log('--- Limits and validation');
{ const b = JSON.parse(JSON.stringify(X.meyerhof));
  b.D = 0; ok('Zero diameter rejected', E.compute(b).status === 'INVALID');
  b.D = 0.9; b.layers[1].top = 3; ok('Overlapping layers rejected', E.compute(b).status === 'INVALID');
  b.layers[1].top = 4; b.L = 40; ok('No extrapolation below investigated depth', E.compute(b).status === 'INVALID');
  b.L = 24; b.mey.Ks = 9; const r = E.compute(b); ok('Ks above 2.6 capped', r.rows[0].fs === 2.6 * 6);
  b.mey.Ks = 2; b.fos.F = 1; ok('Global FOS below 2.0 raised to 2.0', Math.abs(E.compute(b).Qallow - E.compute({ ...b, fos: { ...b.fos, F: 2 } }).Qallow) < 1e-9); }
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
