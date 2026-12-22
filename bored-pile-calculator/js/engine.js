/* Bored pile axial capacity engine.
   Units: m, kPa, kN, m².  All functions are pure; no results are hard-coded. */
(function (g) {
  'use strict';
  const PI = Math.PI;

  // Soil types and their behaviour: c = cohesive (alpha method applicable), n = cohesionless
  const TYPES = {
    'Clay': 'c', 'Silty clay': 'c', 'Clayey silt': 'c',
    'Sandy silt': 'n', 'Silty sand': 'n', 'Sand': 'n', 'Gravel': 'n'
  };

  // O'Neill & Reese (1999) rigidity index vs undrained strength (as tabulated in
  // FHWA-IF-99-025; reproduced in Reese et al. 2006). su (kPa) -> Ir
  const IR_TABLE = [[25, 50], [50, 150], [100, 250], [200, 300]];

  /* Input limits. Meyerhof-form SPT coefficients and factors of safety follow Malaysian bored-pile
     practice (Gue, Tan & Liew 2003, citing Tan et al. 1998 and Chang & Broms 1991). Exclusion zones
     follow O'Neill & Reese (1999) and may only be made more conservative. Out-of-range values are capped. */
  const MY = 'Gue, Tan & Liew 2003', OR = 'O’Neill & Reese 1999', CALC = 'calculator range';
  const fl = v => Number.isInteger(v) && v < 5 ? v.toFixed(1) : String(v);
  const LIM = {
    Ks: { lo: 2.0, hi: 2.6, src: MY, label: 'Ks' },
    Kb: { lo: 7, hi: 60, src: 'Tan et al. 1998; Chang & Broms 1991; Toh et al. 1989, via Gue, Tan & Liew 2003', label: 'Kb' },
    fsMax: { lo: 0, hi: 200, src: MY, label: 'Limit fs' },
    F: { lo: 2.0, hi: 5, src: MY, hiSrc: CALC, label: 'Global FOS' },
    Fs: { lo: 1.5, hi: 5, src: MY, hiSrc: CALC, label: 'Shaft FOS' },
    Fb: { lo: 3.0, hi: 5, src: MY, hiSrc: CALC, label: 'Base FOS' },
    topEx: { lo: 1.5, hi: 5, src: OR, hiSrc: CALC, label: 'Top exclusion zone' },
    botExD: { lo: 1.0, hi: 3, src: OR, hiSrc: CALC, label: 'Bottom exclusion zone' },
    N: { lo: 0, hi: 150, src: 'Chang & Broms 1991, via Gue, Tan & Liew 2003', label: 'SPT N' },
    cu: { lo: 0, hi: 253, src: 'Cu/pa ≤ 2.5, O’Neill & Reese 1999', label: 'Cu' },
    D: { lo: 0.3, hi: 3.0, src: CALC, label: 'Pile diameter' },
    L: { lo: 1, hi: 100, src: CALC, label: 'Pile length' },
    W: { lo: 1, hi: 100000, src: CALC, label: 'Load' },
    depth: { lo: 1, hi: 100, src: CALC, label: 'Depth' },
    step: { lo: 0.01, hi: 1, src: CALC, label: 'Search increment' }
  };
  function cap(key, v, warnings) {
    const l = LIM[key]; if (v === null) return v;
    if (v < l.lo || v > l.hi) {
      const c = Math.min(l.hi, Math.max(l.lo, v));
      warnings.push(`${l.label} = ${v} is outside the allowed range ${l.hi === Infinity ? '≥ ' + fl(l.lo) : fl(l.lo) + '–' + fl(l.hi)} (${l.src}); ${c} is used.`);
      return c;
    }
    return v;
  }

  const num = v => (v === '' || v === null || v === undefined || isNaN(+v)) ? null : +v;
  const r2 = x => Math.round(x * 100) / 100;

  /* Alpha factor, O'Neill & Reese (1999) for drilled shafts in cohesive soil.
     Returns {alpha, ratio, inRange}. cu/pa > 2.5 is outside the method (IGM). */
  function alphaOR(cu, pa) {
    const ratio = cu / pa;
    if (!(cu > 0) || !(pa > 0)) return { alpha: null, ratio, inRange: false };
    if (ratio <= 1.5) return { alpha: 0.55, ratio, inRange: true };
    if (ratio <= 2.5) return { alpha: 0.55 - 0.1 * (ratio - 1.5), ratio, inRange: true };
    return { alpha: null, ratio, inRange: false };
  }

  /* Ir from tabulated values, linear interpolation; clamped (not extrapolated) at the ends. */
  function irFromTable(cu) {
    const t = IR_TABLE;
    if (cu <= t[0][0]) return { Ir: t[0][1], clamped: cu < t[0][0] };
    if (cu >= t[t.length - 1][0]) return { Ir: t[t.length - 1][1], clamped: false };
    for (let i = 0; i < t.length - 1; i++) {
      const [a, ia] = t[i], [b, ib] = t[i + 1];
      if (cu >= a && cu <= b) return { Ir: ia + (ib - ia) * (cu - a) / (b - a), clamped: false };
    }
  }

  /* Layers in use: uniform mode = one layer from 0 to investigation depth. */
  function getLayers(s) {
    if (s.soilMode === 'uniform') {
      const u = s.uniform;
      return [{ id: 'u', type: u.type, top: 0, bot: num(u.depth), N: num(u.N), cu: num(u.cu), alphaOv: num(u.alphaOv) }];
    }
    return s.layers.map(l => ({ ...l, top: num(l.top), bot: num(l.bot), N: num(l.N), cu: num(l.cu), alphaOv: num(l.alphaOv) }));
  }

  /* Profile checks: positive thickness, sorted, no overlaps, no gaps. */
  function checkProfile(layers) {
    const errors = [], warnings = [];
    if (!layers.length) { errors.push('No soil layers defined.'); return { errors, warnings, bottom: 0 }; }
    const L = [...layers].sort((a, b) => (a.top ?? 0) - (b.top ?? 0));
    L.forEach((l, i) => {
      if (l.top === null || l.bot === null) errors.push(`Layer ${i + 1}: start and end depth are required.`);
      else if (l.top < 0) errors.push(`Layer ${i + 1}: start depth cannot be negative.`);
      else if (l.bot <= l.top) errors.push(`Layer ${i + 1}: end depth must be greater than start depth.`);
      if (!(l.type in TYPES)) errors.push(`Layer ${i + 1}: unknown soil type.`);
      if (i > 0 && L[i - 1].bot !== null && l.top !== null) {
        if (l.top < L[i - 1].bot - 1e-9) errors.push(`Layers ${i} and ${i + 1} overlap (${L[i - 1].bot} m > ${l.top} m).`);
        else if (l.top > L[i - 1].bot + 1e-9) errors.push(`Gap between layers ${i} and ${i + 1} (${L[i - 1].bot}–${l.top} m). Soil data required.`);
      }
    });
    if (L[0].top !== null && L[0].top > 0) errors.push('The profile must start at ground level (0 m).');
    const bottom = Math.max(...L.map(l => l.bot ?? 0));
    return { errors, warnings, bottom, sorted: L };
  }

  function layerAt(layers, z) {
    // layer containing depth z (top <= z < bot); at the profile bottom returns the last layer
    let hit = layers.find(l => z >= l.top && z < l.bot);
    if (!hit && layers.length && Math.abs(z - layers[layers.length - 1].bot) < 1e-9) hit = layers[layers.length - 1];
    return hit || null;
  }

  /* Factor of safety approach, chosen by the user (s.fos.type):
     'global'   Qallow = Qult / Fg                                   (Fg >= 2.0)
     'separate' Qallow = Qs/Fs + Qb/Fb                               (Fs >= 1.5, Fb >= 3.0)
     'lesser'   Qallow = min(Qs/Fs + Qb/Fb, Qult/Fg), Malaysian practice (Gue, Tan & Liew 2003) */
  const FOS_TYPES = ['global', 'separate', 'lesser'];
  function fosApply(s, Qs, Qb, Qult, errors, warnings) {
    const f = s.fos, type = FOS_TYPES.includes(f.type) ? f.type : 'global';
    let Fs = num(f.Fs), Fb = num(f.Fb), F = num(f.F);
    const needG = type !== 'separate', needS = type !== 'global';
    if (needG && !(F > 0)) errors.push('Enter the global factor of safety Fg.');
    if (needS && (!(Fs > 0) || !(Fb > 0))) errors.push('Enter both the shaft factor Fs and the base factor Fb.');
    if (errors.length) return { Qallow: null, type };
    if (needG) F = cap('F', F, warnings);
    if (needS) { Fs = cap('Fs', Fs, warnings); Fb = cap('Fb', Fb, warnings); }
    const A = needS ? Qs / Fs + Qb / Fb : null, B = needG ? Qult / F : null;
    if (type === 'global') return { Qallow: B, B, F, type };
    if (type === 'separate') return { Qallow: A, A, Fs, Fb, type };
    return { Qallow: Math.min(A, B), A, B, Fs, Fb, F, type, gov: A <= B ? 'partial' : 'global' };
  }

  /* Main calculation at pile length Lp (defaults to s.L). */
  function compute(s, Lp) {
    const errors = [], warnings = [], notes = [];
    let D = num(s.D); const L = num(Lp ?? s.L);
    if (D > 0) D = cap('D', D, warnings);
    if (!(D > 0)) errors.push('Pile diameter D must be greater than zero.');
    if (!(L > 0)) errors.push('Pile length L must be greater than zero.');
    if (D > 0 && D > 4) warnings.push('D > 4 m is outside the usual range for bored piles; check input.');
    const layers0 = getLayers(s);
    const pc = checkProfile(layers0);
    errors.push(...pc.errors);
    const layers = pc.sorted || layers0;
    const bottom = pc.bottom;
    if (L > 0 && bottom > 0 && L > bottom + 1e-9) errors.push(`Pile length (${L} m) exceeds the soil investigation depth (${bottom} m). Results are not extrapolated.`);
    const res = { method: s.method, D, L, errors, warnings, notes, bottom, rows: [], Qs: null, Qb: null, Qult: null, Qallow: null };
    if (errors.length) return finish(s, res);

    const Ab = PI * D * D / 4, P = PI * D;
    Object.assign(res, { Ab, P, As: P * L });

    if (s.method === 'meyerhof') meyerhof(s, res, layers);
    else alpha(s, res, layers);
    if (res.errors.length) return finish(s, res);

    res.baseOn = !!s.baseOn;
    if (!res.baseOn) { res.qbCalc = res.qb; res.QbCalc = res.Qb; res.qb = 0; res.Qb = 0; if (res.base) res.base.excluded = true; }
    else res.warnings.push('Base resistance is counted. Malaysian practice allows this only where base cleaning is assured: dry hole, base inspection or base grouting (Gue, Tan & Liew 2003).');
    res.Qult = res.Qs + res.Qb;
    const fa = fosApply(s, res.Qs, res.Qb, res.Qult, res.errors, res.warnings);
    res.fos = fa; res.Qallow = fa.Qallow;
    return finish(s, res);
  }

  function meyerhof(s, res, layers) {
    const m = s.mey, { errors, warnings } = res;
    let Ks = num(m.Ks), Kb = num(m.Kb), fsMax = num(m.fsMax) ?? 200, qbMax = null, Ncap = null;
    if (Ks === null) errors.push('Shaft resistance coefficient Ks is required (user-defined; must be verified for bored piles).');
    else if (Ks < 0) errors.push('Ks cannot be negative.');
    if (Kb === null && s.baseOn) errors.push('Base resistance coefficient Kb is required when base resistance is counted.');
    else if (Kb < 0) errors.push('Kb cannot be negative.');
    if (fsMax !== null && fsMax <= 0) errors.push('Shaft resistance limit must be greater than zero, or left blank.');
    if (qbMax !== null && qbMax <= 0) errors.push('Base resistance limit must be greater than zero, or left blank.');
    if (Ncap !== null && Ncap <= 0) errors.push('N-value cap must be greater than zero, or left blank.');
    if (errors.length) return;
    Ks = cap('Ks', Ks, warnings); if (Kb !== null) Kb = cap('Kb', Kb, warnings); fsMax = cap('fsMax', fsMax, warnings);
    const L = res.L, P = res.P;
    let Qs = 0;
    layers.forEach((l, i) => {
      const z1 = Math.max(l.top, 0), z2 = Math.min(l.bot, L), len = Math.max(0, z2 - z1);
      const row = { id: l.id, i: i + 1, type: l.type, top: l.top, bot: l.bot, z1, z2: Math.max(z1, z2), len, N: l.N, cu: l.cu, applicable: true, fs: null, Q: 0, note: '' };
      if (l.N === null || l.N < 0) {
        if (len > 0) { errors.push(`Layer ${i + 1}: SPT N-value is required for the Meyerhof method.`); }
        row.applicable = false; row.note = 'N missing';
      } else {
        const Ne = len > 0 ? cap('N', l.N, warnings) : Math.min(l.N, LIM.N.hi);
        let fs = Ks * Ne, lim = false;
        if (fsMax !== null && fs > fsMax) { fs = fsMax; lim = true; }
        row.Ne = Ne; row.fs = fs; row.limited = lim; row.Q = fs * P * len;
        if (TYPES[l.type] === 'c' && len > 0) row.note = 'Cohesive layer: SPT correlation less reliable; verify';
        if (lim) row.note = (row.note ? row.note + '; ' : '') + 'fs limited';
      }
      Qs += row.Q; res.rows.push(row);
    });
    if (layers.some((l, i) => TYPES[l.type] === 'c' && res.rows[i].len > 0))
      warnings.push('The pile passes through cohesive layers. SPT-based correlations are mainly intended for cohesionless soils; the Alpha method is usually preferred in clay.');
    // base
    let Nb, src;
    if (s.soilMode === 'uniform') { Nb = num(s.uniform.Nb); src = 'representative base N (input)'; }
    else {
      const tl = layerAt(layers, L);
      Nb = tl ? tl.N : null; src = tl ? `N of the layer at the pile toe (${tl.type}, ${tl.top}–${tl.bot} m)` : '';
    }
    if (!s.baseOn && (Nb === null || Nb < 0 || Kb === null)) {
      // base switched off and its data not given: nothing to calculate, nothing required
      Object.assign(res, { Qs, qb: 0, Qb: 0, base: { skipped: true, Ks, fsMax } }); return;
    }
    if (Nb === null || Nb < 0) { errors.push('Representative base SPT N-value is required when base resistance is counted.'); return; }
    if (Math.abs(L - res.bottom) < 1e-9) warnings.push('Pile toe is at the bottom of the investigated profile: no data below the toe to confirm base conditions.');
    const Nbe = s.baseOn ? cap('N', Nb, warnings) : Math.min(Nb, LIM.N.hi);
    let qb = Kb * Nbe, qlim = false;
    if (qbMax !== null && qb > qbMax) { qb = qbMax; qlim = true; }
    Object.assign(res, { Qs, qb, Qb: qb * res.Ab, base: { Nb, Nbe, src, limited: qlim, Ks, Kb, fsMax, qbMax, Ncap } });
  }

  function alpha(s, res, layers) {
    const a = s.alp, { errors, warnings } = res;
    const pa = 101.325, fsMax = null, qbMax = null;
    let topEx = num(a.topEx), botExD = num(a.botExD);
    if (topEx === null || topEx < 0) errors.push('Top exclusion length must be zero or positive.');
    if (botExD === null || botExD < 0) errors.push('Bottom exclusion (× D) must be zero or positive.');
    if (fsMax !== null && fsMax <= 0) errors.push('Shaft resistance limit must be greater than zero, or left blank.');
    if (qbMax !== null && qbMax <= 0) errors.push('Base resistance limit must be greater than zero, or left blank.');
    if (errors.length) return;
    topEx = cap('topEx', topEx, warnings); botExD = cap('botExD', botExD, warnings);
    const L = res.L, D = res.D, P = res.P;
    const zA = topEx, zB = L - botExD * D;
    res.zone = { zA, zB, topEx, botEx: botExD * D };
    if (zB <= zA) warnings.push('Shaft exclusion zones cover the entire pile length: no shaft resistance is counted.');
    let Qs = 0;
    layers.forEach((l, i) => {
      const z1 = Math.max(l.top, zA), z2 = Math.min(l.bot, zB), len = Math.max(0, z2 - z1);
      const inPile = Math.min(l.bot, L) - Math.max(l.top, 0) > 0;
      const row = { id: l.id, i: i + 1, type: l.type, top: l.top, bot: l.bot, z1, z2: Math.max(z1, z2), len, N: l.N, cu: l.cu, applicable: false, alpha: null, fs: null, Q: 0, note: '' };
      if (TYPES[l.type] !== 'c') {
        row.note = 'Cohesionless: Alpha method not applicable; shaft resistance not counted';
        if (inPile) warnings.push(`Layer ${i + 1} (${l.type}) is cohesionless. The Alpha method is not applied; its shaft resistance is excluded (conservative). Use an effective-stress (beta) or SPT method for this layer.`);
      } else if (l.cu === null || l.cu <= 0) {
        if (inPile) errors.push(`Layer ${i + 1}: undrained shear strength Cu is required.`);
        row.note = 'Cu missing';
      } else {
        const ar = alphaOR(l.cu, pa);
        row.ratio = ar.ratio;
        if (false) {
          if (l.alphaOv <= 0 || l.alphaOv > 1.0) { errors.push(`Layer ${i + 1}: α override must be between 0 and 1.0.`); return; }
          row.alpha = l.alphaOv; row.alphaSrc = 'manual'; row.applicable = true;
          if (inPile) warnings.push(`Layer ${i + 1}: α manually overridden (${l.alphaOv}). Calculated value ${ar.alpha === null ? 'not available' : ar.alpha.toFixed(3)}. Justify the override.`);
        } else if (ar.inRange) { row.alpha = ar.alpha; row.alphaSrc = 'O’Neill & Reese (1999)'; row.applicable = true; }
        else {
          row.note = 'Cu/pa > 2.5: outside method (cohesive IGM). Excluded unless α is overridden';
          if (inPile) warnings.push(`Layer ${i + 1}: Cu/pa = ${ar.ratio.toFixed(2)} > 2.5. O’Neill & Reese treat this as a cohesive intermediate geomaterial; the soil-α correlation is not extrapolated and the layer's shaft resistance is excluded.`);
        }
        if (row.applicable) {
          let fs = row.alpha * l.cu, lim = false;
          if (fsMax !== null && fs > fsMax) { fs = fsMax; lim = true; }
          row.fs = fs; row.limited = lim; row.Q = fs * P * len;
          if (lim) row.note = 'fs limited';
        }
      }
      Qs += row.Q; res.rows.push(row);
    });
    // base: average Cu from the toe to 2D below the toe
    let cub, src, zoneTxt = '';
    const toe = layerAt(layers, L);
    if (s.soilMode === 'uniform') { cub = num(s.uniform.cub); src = 'representative base Cu (input)'; if (TYPES[s.uniform.type] !== 'c') errors.push('Uniform soil is cohesionless: the Alpha method cannot be applied.'); }
    else {
      const zEnd = L + 2 * D; let sum = 0, len = 0, nonC = false;
      layers.forEach(l => {
        const z1 = Math.max(l.top, L), z2 = Math.min(l.bot, zEnd), t = z2 - z1;
        if (t > 0) { if (TYPES[l.type] !== 'c' || l.cu === null) nonC = true; else { sum += l.cu * t; len += t; } }
      });
      if (len > 0) cub = sum / len;
      zoneTxt = `${L.toFixed(2)}–${Math.min(zEnd, res.bottom).toFixed(2)} m`;
      src = `thickness-weighted mean Cu from toe to 2D below toe (${zoneTxt})`;
      if (zEnd > res.bottom + 1e-9) warnings.push(`Base influence zone (toe to 2D below, to ${zEnd.toFixed(2)} m) extends below the investigated depth (${res.bottom} m). Base Cu uses available data only.`);
      if (nonC) warnings.push('Cohesionless or missing-Cu material lies within 2D below the toe; it is ignored in the base Cu average. Verify base conditions.');
    }
    if (toe && TYPES[toe.type] !== 'c' && s.soilMode !== 'uniform') {
      warnings.push(`The pile toe is in a cohesionless layer (${toe.type}). Undrained base resistance (Nc·Cu) is not applicable: Qb = 0 here.`);
      Object.assign(res, { Qs, qb: 0, Qb: 0, base: { cub: null, src: 'toe in cohesionless soil', na: true } });
      return;
    }
    if (!(cub > 0)) {
      if (!s.baseOn) { Object.assign(res, { Qs, qb: 0, Qb: 0, base: { cub: null, skipped: true, pa } }); return; }
      errors.push('Representative base Cu is required when base resistance is counted.'); return;
    }
    // Nc*
    let Ir = null, Nc, ncSrc, clamp = false, depthNc = a.ncMode === 'depth';
    const LD = L / D;
    if (depthNc) {
      // Depth-factor form used in the user's course material: Nc = 6[1 + 0.2(L/D)] <= 9 (source to be verified)
      Nc = Math.min(9, 6 * (1 + 0.2 * LD)); ncSrc = 'depth';
      warnings.push('Nc from the depth-factor formula 6[1 + 0.2(L/D)] ≤ 9 (course material). Its source is not verified here; the default is the O’Neill & Reese (1999) rigidity-index method.');
    } else if (false) {
      Nc = num(a.NcMan);
      if (!(Nc > 0)) { errors.push('Manual Nc must be greater than zero.'); return; }
      ncSrc = 'manual'; warnings.push(`Nc manually set to ${Nc}. Calculated Nc* is bypassed; justify this value.`);
    } else {
      if (false) {
        const ratio = num(a.EuRatio);
        if (!(ratio > 0)) { errors.push('Eu/Cu ratio must be greater than zero.'); return; }
        Ir = ratio / 3; ncSrc = 'Ir = Eu/(3Cu) from Eu/Cu input';
      } else {
        const t = irFromTable(cub); Ir = t.Ir; clamp = t.clamped; ncSrc = 'Ir interpolated from O’Neill & Reese (1999) table';
        if (clamp) warnings.push('Base Cu < 25 kPa: Ir taken as 50 (lowest tabulated value), not extrapolated.');
      }
      if (Ir <= 1) { errors.push('Rigidity index must exceed 1.'); return; }
      Nc = Math.min(9, 1.33 * (Math.log(Ir) + 1));
    }
    const fD = !depthNc && LD < 3 ? 0.667 * (1 + LD / 6) : 1;
    if (!depthNc && LD < 3) warnings.push(`L/D = ${LD.toFixed(2)} < 3: base resistance reduced by factor ${fD.toFixed(3)}.`);
    let qb = fD * Nc * cub, qlim = false;
    if (qbMax !== null && qb > qbMax) { qb = qbMax; qlim = true; }
    Object.assign(res, { Qs, qb, Qb: qb * res.Ab, base: { cub, src, Ir, Nc, ncSrc, fD, LD, limited: qlim, qbMax, pa } });
  }

  function finish(s, res) {
    const W = num(s.load.P);
    res.W = W;
    if (res.errors.length || res.Qallow === null || !(res.Qallow > 0)) {
      res.status = 'INVALID';
      if (!res.errors.length && res.Qallow !== null) res.errors.push('Calculated allowable capacity is zero; check inputs.');
      res.util = null; return res;
    }
    if (!(W > 0)) { res.status = 'INVALID'; res.errors.push('Working load must be greater than zero.'); res.util = null; return res; }
    res.util = W / res.Qallow * 100;
    res.status = res.Qallow >= W ? 'PASS' : 'FAIL';
    return res;
  }

  /* Required length search (Mode B). Recomputes Qs and Qb at every candidate depth. */
  function search(s) {
    const Lmin = num(s.search.Lmin), Lmax = num(s.search.Lmax), step = num(s.search.step);
    const basis = s.search.basis, target = basis === 'ultimate' ? num(s.search.Qt) : num(s.load.P);
    const out = { basis, target, errors: [], warnings: [], trace: [], L: null };
    if (!(Lmin > 0)) out.errors.push('Minimum search depth must be greater than zero.');
    if (!(Lmax > 0) || (Lmin > 0 && Lmax <= Lmin)) out.errors.push('Maximum search depth must exceed the minimum.');
    if (!(step >= 0.01)) out.errors.push('Search step must be at least 0.01 m.');
    if (!(target > 0)) out.errors.push(basis === 'ultimate' ? 'Target ultimate load must be greater than zero.' : 'Working load must be greater than zero.');
    const pc = checkProfile(getLayers(s));
    if (pc.errors.length) out.errors.push(...pc.errors);
    if (out.errors.length) return out;
    let top = Lmax;
    if (Lmax > pc.bottom) { top = pc.bottom; out.warnings.push(`Search limited to the investigated depth (${pc.bottom} m); no extrapolation below it.`); }
    const n = Math.floor((top - Lmin) / step + 1e-9);
    // Ultimate basis needs no working load or factor of safety: placeholders keep those checks quiet (Qult is unaffected).
    const sc = basis === 'ultimate' ? { ...s, load: { P: 1 }, fos: { type: 'global', F: LIM.F.lo } } : s;
    let anyValid = false, lastErr = [];
    for (let k = 0; k <= n; k++) {
      const L = +(Lmin + k * step).toFixed(4);
      const r = compute(sc, L);
      const cap = basis === 'ultimate' ? r.Qult : r.Qallow;
      const valid = !r.errors.length;
      if (valid) anyValid = true; else lastErr = r.errors;
      out.trace.push({ L, Qs: r.Qs, Qb: r.Qb, Qult: r.Qult, Qallow: basis === 'ultimate' ? null : r.Qallow, ok: cap !== null && cap >= target, valid });
      if (cap !== null && valid && cap >= target) { out.L = L; out.result = r; if (basis === 'ultimate') { r.Qallow = null; r.fos = null; r.status = null; r.util = null; } break; }
    }
    if (out.L === null && !anyValid) out.errors.push(...[...new Set(lastErr)].filter(e => !/^Pile length .* exceeds/.test(e)));
    else if (out.L === null) out.warnings.push(`Required ${basis === 'ultimate' ? 'ultimate' : 'allowable'} capacity of ${target} kN is not reached between ${Lmin} m and ${r2(top)} m. Increase the diameter, extend the investigation, or review parameters.`);
    return out;
  }

  /* Capacity vs depth curve. */
  function curve(s, step) {
    const pc = checkProfile(getLayers(s)); const D = num(s.D);
    if (pc.errors.length || !(D > 0)) return [];
    const st = step || Math.max(0.25, pc.bottom / 120), out = [];
    for (let L = st; L <= pc.bottom + 1e-9; L += st) {
      const r = compute(s, +L.toFixed(4));
      if (r.Qult !== null) out.push({ L: +L.toFixed(2), Qs: r.Qs, Qb: r.Qb, Qult: r.Qult, Qallow: r.Qallow });
    }
    return out;
  }

  g.PileEngine = { fl, FOS_TYPES, LIM, TYPES, IR_TABLE, alphaOR, irFromTable, getLayers, checkProfile, compute, search, curve, num };
})(typeof window !== 'undefined' ? window : globalThis);
