/* Independent check of the calculation engine against hand calculations.
   Run with Node.js from the project folder:   node tests/verify.js            */
require('../js/engine.js');
require('../js/examples.js');
const E = globalThis.PileEngine, X = globalThis.PileExamples;
let fails = 0;
const near = (name, got, want, tol = 1e-6) => {
  const ok = Math.abs(got - want) <= tol * Math.max(1, Math.abs(want));
  if (!ok) fails++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}: ${got?.toFixed?.(3)} (expected ${want.toFixed(3)})`);
};

/* Meyerhof example, by hand: fs = min(2.0 N, 150) kPa, qb = min(75 N, 7500) kPa, D = 0.9 m, L = 24 m */
{
  const D = 0.9, P = Math.PI * D, Ab = Math.PI * D * D / 4;
  const Qs = [[6, 4], [15, 6], [28, 6], [45, 8]].reduce((a, [N, h]) => a + Math.min(2 * N, 150) * P * h, 0);
  const Qb = Math.min(75 * 60, 7500) * Ab;
  const r = E.compute(X.meyerhof);
  near('Meyerhof Qs', r.Qs, Qs); near('Meyerhof Qb', r.Qb, Qb); near('Meyerhof Qult', r.Qult, Qs + Qb); near('Meyerhof Qallow', r.Qallow, (Qs + Qb) / 2.5);
  console.log('     status', r.status);
}

/* Alpha example, by hand: O'Neill & Reese (1999), D = 1.0 m, L = 22 m, shaft counted 1.5 m to L - 1D */
{
  const P = Math.PI, Ab = Math.PI / 4, pa = 101.325;
  const a = c => { const x = c / pa; return x <= 1.5 ? 0.55 : 0.55 - 0.1 * (x - 1.5); };
  const Qs = [[40, 1.5], [75, 6], [110, 7], [190, 5]].reduce((s, [c, h]) => s + a(c) * c * P * h, 0);
  const Ir = 250 + 50 * (190 - 100) / 100, Nc = 1.33 * (Math.log(Ir) + 1);
  const Qb = Nc * 190 * Ab;
  const r = E.compute(X.alpha);
  near('Alpha Qs', r.Qs, Qs); near('Alpha Nc*', r.base.Nc, Nc); near('Alpha Qb', r.Qb, Qb); near('Alpha Qallow', r.Qallow, (Qs + Qb) / 2.5);
  console.log('     status', r.status);
}

/* Input validation */
{
  const b = JSON.parse(JSON.stringify(X.meyerhof));
  b.D = 0; const z = E.compute(b); if (z.status !== 'INVALID') fails++; console.log(`${z.status === 'INVALID' ? 'OK  ' : 'FAIL'} zero diameter rejected`);
  b.D = 0.9; b.layers[1].top = 3; const o = E.compute(b); if (o.status !== 'INVALID') fails++; console.log(`${o.status === 'INVALID' ? 'OK  ' : 'FAIL'} overlapping layers rejected`);
  b.layers[1].top = 4; b.L = 40; const d = E.compute(b); if (d.status !== 'INVALID') fails++; console.log(`${d.status === 'INVALID' ? 'OK  ' : 'FAIL'} no extrapolation below investigated depth`);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
