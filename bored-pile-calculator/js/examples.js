/* Example data sets (illustrative only). */
(function (g) {
  const base = {
    project: { name: 'Example project: bridge pier foundation', by: '', date: '' },
    D: 0.9, L: 24,
    load: { P: 2500 },
    fos: { type: 'global', F: 2.0, Fs: 1.5, Fb: 3.0 }, baseOn: false,
    search: { Lmin: 5, Lmax: 30, step: 0.1, basis: 'working', Qt: 6000 },
    uniform: { type: 'Silty sand', depth: 30, N: 20, Nb: 40, cu: 80, cub: 120, alphaOv: '' },
    mey: { Ks: 2.0, Kb: 7.5, fsMax: 200, qbMax: '', Ncap: '', NbOv: '' },
    alp: { pa: 101.325, topEx: 1.5, botExD: 1.0, fsMax: '', qbMax: '', ncMode: 'table', EuRatio: 500, NcMan: '', cubOv: '' }
  };
  const meyerhof = Object.assign(JSON.parse(JSON.stringify(base)), {
    method: 'meyerhof', soilMode: 'profile', load: { P: 1600 },
    layers: [
      { id: 1, type: 'Silty clay', top: 0, bot: 4, N: 6, cu: 35, alphaOv: '' },
      { id: 2, type: 'Silty sand', top: 4, bot: 10, N: 15, cu: '', alphaOv: '' },
      { id: 3, type: 'Sandy silt', top: 10, bot: 16, N: 28, cu: '', alphaOv: '' },
      { id: 4, type: 'Sand', top: 16, bot: 24, N: 45, cu: '', alphaOv: '' },
      { id: 5, type: 'Gravel', top: 24, bot: 30, N: 60, cu: '', alphaOv: '' }
    ]
  });
  const alpha = Object.assign(JSON.parse(JSON.stringify(base)), {
    method: 'alpha', soilMode: 'profile', D: 1.0, L: 22,
    load: { P: 1600 },
    layers: [
      { id: 1, type: 'Clay', top: 0, bot: 3, N: 4, cu: 40, alphaOv: '' },
      { id: 2, type: 'Clay', top: 3, bot: 9, N: 9, cu: 75, alphaOv: '' },
      { id: 3, type: 'Silty clay', top: 9, bot: 16, N: 16, cu: 110, alphaOv: '' },
      { id: 4, type: 'Clay', top: 16, bot: 30, N: 25, cu: 190, alphaOv: '' }
    ]
  });
  g.PileExamples = { meyerhof, alpha };
})(typeof window !== 'undefined' ? window : globalThis);
