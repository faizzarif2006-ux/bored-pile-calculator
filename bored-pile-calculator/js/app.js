/* Bored Pile Design Calculator: user interface (React + htm, Chart.js, KaTeX). */
{
const { useState, useEffect, useMemo, useRef, useCallback } = React;
const html = htm.bind(React.createElement);
const E = window.PileEngine, X = window.PileExamples;
const PI = Math.PI;
const FONT = '"Red Hat Text", Arial, sans-serif';

/* ---------- helpers ---------- */
const fmt = (x, d = 1) => (x === null || x === undefined || !isFinite(x)) ? '—' : Number(x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const f = (x, d = 2) => (x === null || x === undefined || !isFinite(x)) ? '?' : Number(x).toFixed(d);
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const clone = o => JSON.parse(JSON.stringify(o));
const getIn = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
function setIn(o, p, v) { const k = p.split('.'); const c = Array.isArray(o) ? [...o] : { ...o }; c[k[0]] = k.length === 1 ? v : setIn(o[k[0]] ?? {}, k.slice(1).join('.'), v); return c; }
const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const METHOD = { meyerhof: 'Meyerhof SPT method', alpha: 'Reese & O’Neill Alpha method' };
const SOIL_COL = { 'Clay': '#b8896a', 'Silty clay': '#c9a280', 'Clayey silt': '#d5bd96', 'Sandy silt': '#e2d2a6', 'Silty sand': '#ead79c', 'Sand': '#f0d67c', 'Gravel': '#bdb8a8' };
const DISCLAIMER = 'This calculator is intended for educational purposes and preliminary engineering assessment only. Final bored pile design requires verified soil investigation data, settlement analysis, structural capacity checks, applicable design standards, pile testing and review by a qualified professional engineer.';
const ROUTES = [['overview', 'Overview'], ['meyerhof', 'Meyerhof Method'], ['reese-oneill', 'Reese & O’Neill Method'], ['pile-length', 'Pile Length Calculator'], ['graphs', 'Graph & Analysis'], ['report', 'Calculation Report'], ['references', 'Engineering References']];
const routeFromHash = () => { const h = location.hash.replace('#', ''); return ROUTES.some(r => r[0] === h) ? h : null; };

function blank() {
  return {
    method: 'meyerhof', soilMode: 'profile', example: null,
    project: { name: '', by: '', date: today() }, D: '', L: '',
    load: { P: '' }, fos: { type: 'global', F: '', Fs: '', Fb: '' }, baseOn: false,
    search: { Lmin: '', Lmax: '', step: 0.1, basis: 'working', Qt: '' },
    uniform: { type: 'Sand', depth: '', N: '', Nb: '', cu: '', cub: '', alphaOv: '' },
    mey: { Ks: '', Kb: '', fsMax: '', qbMax: '', Ncap: '', NbOv: '' },
    alp: { pa: 101.325, topEx: 1.5, botExD: 1, fsMax: '', qbMax: '', ncMode: 'table', EuRatio: '', NcMan: '', cubOv: '' },
    layers: [{ id: 1, type: 'Sand', top: 0, bot: '', N: '', cu: '', alphaOv: '' }]
  };
}
function clean(s) {
  if (!s) return s;
  s = clone(s);
  (s.layers || []).forEach(l => { l.alphaOv = ''; });
  if (s.uniform) s.uniform.alphaOv = '';
  if (s.mey) s.mey.NbOv = '';
  if (s.alp) { s.alp.cubOv = ''; s.alp.NcMan = ''; if (s.alp.ncMode !== 'depth') s.alp.ncMode = 'table'; s.alp.EuRatio = ''; s.alp.pa = 101.325; s.alp.fsMax = ''; s.alp.qbMax = ''; }
  if (s.mey) { s.mey.Ncap = ''; s.mey.qbMax = ''; }
  s.fos = { Fs: 1.5, Fb: 3.0, F: 2.0, ...(s.fos || {}) };
  if (!E.FOS_TYPES.includes(s.fos.type)) s.fos.type = 'global';
  if (s.fos.F === '' || +s.fos.F < 2) s.fos.F = 2.0;
  if (typeof s.baseOn !== 'boolean') s.baseOn = false;
  return s;
}
function example(k) { const s = clean(X[k]); s.example = k; s.project.date = today(); return s; }
function loadSaved() { try { const v = JSON.parse(ls('bpc-v1')); return v && v.layers ? clean(v) : null; } catch (e) { return null; } }

/* chart palette (CSS light-dark() is not readable from JS, so colours are explicit) */
function pal(dark, paper) {
  if (paper) dark = false;
  return dark
    ? { ink: '#e8edf7', mut: '#9aa7c2', grid: 'rgba(154,167,194,.16)', c: ['#78a8ff', '#3ccf7f', '#ffb547', '#ff6b62', '#c7a6ff', '#e8edf7'] }
    : { ink: '#0b1633', mut: '#56627e', grid: 'rgba(11,31,75,.09)', c: ['#1d5fd6', '#14804a', '#c27c00', '#c42d28', '#6b46c1', '#0b1f4b'] };
}

/* ---------- standalone file saving (browser download) ---------- */
function nativeSave({ filename, data }) {
  return new Promise((res, rej) => {
    try {
      const isCsv = /\.csv$/i.test(filename);
      const type = isCsv ? 'text/csv;charset=utf-8' : /\.pdf$/i.test(filename) ? 'application/pdf' : 'text/plain;charset=utf-8';
      const blob = data instanceof Blob ? data : new Blob([isCsv ? '\ufeff' + data : data], { type });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      res({ status: 'saved' });
    } catch (e) { rej({ code: 'unavailable', message: e.message }); }
  });
}

/* ---------- small components ---------- */
function Tex({ t, block }) {
  const h = useMemo(() => { try { return window.katex ? katex.renderToString(t, { throwOnError: false, displayMode: !!block }) : esc(t); } catch (e) { return esc(t); } }, [t, block]);
  return html`<span dangerouslySetInnerHTML=${{ __html: h }}></span>`;
}

/* Hard limits: a value above the maximum is replaced as it is typed; a value below the minimum on leaving the field. */
function rangeText(L, unit) {
  const u = unit && unit !== '× D' ? ' ' + unit : (unit === '× D' ? ' × D' : '');
  if (L.hi === Infinity) return `Minimum ${E.fl(L.lo)}${u} (${L.src})`;
  if (L.hiSrc) return `Minimum ${E.fl(L.lo)}${u} (${L.src}); maximum ${E.fl(L.hi)}${u} (${L.hiSrc})`;
  return `Allowed ${E.fl(L.lo)}–${E.fl(L.hi)}${u} (${L.src})`;
}
function clampTyped(L, raw) { const n = E.num(raw); return n !== null && n > L.hi ? String(L.hi) : (n !== null && n < 0 ? String(L.lo) : raw); }
function clampLeft(L, raw) { const n = E.num(raw); return n !== null && n < L.lo ? String(L.lo) : raw; }
function Num({ label, unit, path, s, set, min = 0, max, help, tag, step = 'any', disabled, lim }) {
  const v = getIn(s, path); const n = E.num(v), L = lim ? E.LIM[lim] : null;
  const range = L ? rangeText(L, unit) : null;
  const out = L && n !== null && (n < L.lo || n > L.hi);
  const bad = out || (v !== '' && v !== null && v !== undefined && (n === null || (min !== null && n < min) || (max !== undefined && n > max)));
  const id = 'f-' + path.replace(/\./g, '-');
  const onChange = e => set(path, L ? clampTyped(L, e.target.value) : e.target.value);
  const onBlur = e => { if (L) { const c = clampLeft(L, e.target.value); if (c !== e.target.value) set(path, c); } };
  return html`<label className=${'fld' + (bad ? ' bad' : '')} htmlFor=${id}>
    <span className="fl">${label}${tag && html`<em className=${'tag ' + tag[0]}>${tag[1]}</em>`}</span>
    <span className="fi"><input id=${id} type="number" inputMode="decimal" step=${step} min=${L ? L.lo : (min ?? undefined)} max=${L ? (L.hi === Infinity ? undefined : L.hi) : max} value=${v ?? ''} disabled=${disabled} onChange=${onChange} onBlur=${onBlur}/>${unit && html`<i>${unit}</i>`}</span>
    ${range && !out && html`<small>${range}</small>`}${help && html`<small>${help}</small>`}
    ${out ? html`<small className="err">${range}. Value set to ${E.fl(Math.min(L.hi, Math.max(L.lo, n)))} when you leave the field.</small>` : bad && html`<small className="err">${n === null ? 'Enter a number' : n < min ? (min === 0 ? 'Cannot be negative' : `Minimum ${min}`) : `Maximum ${max}`}</small>`}
  </label>`;
}
function Txt({ label, path, s, set, type = 'text', ph }) {
  const id = 'f-' + path.replace(/\./g, '-');
  return html`<label className="fld" htmlFor=${id}><span className="fl">${label}</span><span className="fi"><input id=${id} type=${type} placeholder=${ph} value=${getIn(s, path) ?? ''} onChange=${e => set(path, e.target.value)}/></span></label>`;
}
function Sel({ label, path, s, set, opts, help }) {
  const id = 'f-' + path.replace(/\./g, '-');
  return html`<label className="fld" htmlFor=${id}><span className="fl">${label}</span><span className="fi"><select id=${id} value=${getIn(s, path)} onChange=${e => set(path, e.target.value)}>${opts.map(o => html`<option key=${o[0]} value=${o[0]}>${o[1]}</option>`)}</select></span>${help && html`<small>${help}</small>`}</label>`;
}
function Seg({ value, opts, on, label }) {
  return html`<div className="seg" role="group" aria-label=${label}>${opts.map(o => html`<button key=${o[0]} type="button" className=${value === o[0] ? 'on' : ''} aria-pressed=${value === o[0]} onClick=${() => on(o[0])}>${o[1]}</button>`)}</div>`;
}
const Chip = ({ st }) => html`<span className=${'chip ' + st}>${st === 'INVALID' ? 'INVALID INPUT' : st}</span>`;
function Msgs({ r, extra = [] }) {
  const e = (r?.errors || []), w = [...(r?.warnings || []), ...extra];
  if (!e.length && !w.length) return null;
  return html`<ul className="msgs">${e.map((m, i) => html`<li key=${'e' + i} className="e">${m}</li>`)}${w.map((m, i) => html`<li key=${'w' + i}>${m}</li>`)}</ul>`;
}
function ExampleNote({ s }) {
  if (!s.example) return null;
  return html`<div className="ex"><b>Example data</b><span>${s.example === 'meyerhof'
    ? 'Illustrative profile. Ks = 2.0 and Kb = 7.5 kPa per blow, the 200 kPa shaft limit and the factors of safety (shaft 1.5, base 3.0, global 2.0) are within Malaysian bored-pile practice (Gue, Tan & Liew 2003). Base resistance is ignored, as that practice recommends unless base cleaning is assured. Confirm coefficients with project load tests.'
    : 'Illustrative clay profile. The α correlation, Nc* and exclusion zones follow O’Neill & Reese (1999); factors of safety follow Malaysian practice and base resistance is ignored. The soil strengths and loads are demonstration values.'}</span></div>`;
}

/* ---------- cross-section ---------- */
function CrossSection({ s, r, paper, id }) {
  const layers = E.getLayers(s).filter(l => l.top !== null && l.bot !== null && l.bot > l.top).sort((a, b) => a.top - b.top);
  const bottom = layers.length ? Math.max(...layers.map(l => l.bot)) : 0;
  const L = E.num(s.L) || 0, D = E.num(s.D) || 0;
  const zmax = Math.max(bottom, L, 1);
  const W = 600, H = 640, T = 96, B = 46, ky = (H - T - B) / zmax, y = z => T + z * ky;
  const ink = paper ? '#0b1633' : 'currentColor', mut = paper ? '#56627e' : 'currentColor';
  const cx = 330, pw = Math.max(26, Math.min(92, D * ky * 1.6)), x0 = cx - pw / 2, x1 = cx + pw / 2;
  const rows = (r && r.rows) || [];
  const fsm = Math.max(1, ...rows.map(q => q.fs || 0));
  const tick = zmax > 40 ? 10 : zmax > 16 ? 5 : zmax > 6 ? 2 : 1;
  const ticks = []; for (let z = 0; z <= zmax + 1e-9; z += tick) ticks.push(z);
  const arrows = [];
  rows.forEach(q => {
    if (!(q.len > 0) || !(q.fs > 0)) return;
    const n = Math.max(1, Math.round(q.len * ky / 46));
    for (let k = 0; k < n; k++) {
      const z = q.z1 + q.len * (k + 0.5) / n, yy = y(z), a = 8 + 30 * q.fs / fsm;
      arrows.push(html`<g key=${q.i + '-' + k}><line x1=${x0 - 6} y1=${yy + a / 2} x2=${x0 - 6} y2=${yy - a / 2} stroke=${paper ? '#1d5fd6' : 'var(--acc)'} strokeWidth="2" markerEnd=${`url(#ah${id})`}/><line x1=${x1 + 6} y1=${yy + a / 2} x2=${x1 + 6} y2=${yy - a / 2} stroke=${paper ? '#1d5fd6' : 'var(--acc)'} strokeWidth="2" markerEnd=${`url(#ah${id})`}/>
      ${k === Math.floor((n - 1) / 2) && html`<text x=${x1 + 16} y=${yy + 4} fontSize="12" fill=${ink}>fs ${fmt(q.fs, 1)} kPa</text>`}</g>`);
    }
  });
  const zone = r && r.zone;
  const LD = L > 0;
  return html`<svg id=${id} viewBox=${`0 0 ${W} ${H}`} role="img" aria-label="Bored pile cross-section" fontFamily="Red Hat Text, Arial, sans-serif" style=${{ color: paper ? '#0b1633' : 'var(--ink)' }}>
    <defs>
      <marker id=${'ah' + id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill=${paper ? '#1d5fd6' : 'var(--acc)'}/></marker>
      <marker id=${'ak' + id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill=${paper ? '#0b1f4b' : 'currentColor'}/></marker>
      <marker id=${'ab' + id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill=${paper ? '#14804a' : 'var(--ok)'}/></marker>
      <pattern id=${'hz' + id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#c42d28" strokeWidth="2" opacity=".55"/></pattern>
    </defs>
    ${layers.map((l, i) => html`<g key=${i} className="lay"><title>${`${l.type}, ${l.top}–${l.bot} m, N = ${l.N ?? '—'}, Cu = ${l.cu ?? '—'} kPa`}</title>
      <rect className="band" x="60" y=${y(l.top)} width="510" height=${(l.bot - l.top) * ky} fill=${SOIL_COL[l.type] || '#ccc'} opacity=".85" stroke="#fff" strokeOpacity=".5"/>
      ${(l.bot - l.top) * ky > 16 && html`<text x="68" y=${y(l.top) + Math.min(18, (l.bot - l.top) * ky / 2 + 5)} fontSize="12.5" fill="#1d1b16" fontWeight="600">${l.type}</text>`}
      ${(l.bot - l.top) * ky > 32 && html`<text x="68" y=${y(l.top) + 33} fontSize="11.5" fill="#3b372d">${[l.N !== null ? 'N ' + l.N : '', l.cu !== null ? 'Cu ' + l.cu + ' kPa' : ''].filter(Boolean).join(' · ')}</text>`}
    </g>`)}
    ${ticks.map(z => html`<g key=${'t' + z}><line x1="52" x2="60" y1=${y(z)} y2=${y(z)} stroke=${mut}/><text x="48" y=${y(z) + 4} fontSize="11.5" textAnchor="end" fill=${mut}>${z}</text></g>`)}
    <text x="14" y=${T - 8} fontSize="11.5" fill=${mut}>Depth (m)</text>
    <line x1="60" x2="570" y1=${T} y2=${T} stroke=${ink} strokeWidth="2.5"/>
    ${Array.from({ length: 26 }, (_, i) => html`<line key=${'g' + i} x1=${64 + i * 20} y1=${T} x2=${56 + i * 20} y2=${T - 8} stroke=${ink} strokeWidth="1"/>`)}
    <text x="566" y=${T - 12} fontSize="12" textAnchor="end" fill=${ink}>Ground level</text>
    ${LD && html`<g>
      <rect x=${x0} y=${T - 12} width=${pw} height=${y(L) - T + 12} fill="#8e98aa" stroke=${paper ? '#0b1f4b' : 'currentColor'} strokeWidth="1.5"/>
      <rect x=${x0 + pw * 0.18} y=${T - 12} width=${pw * 0.64} height=${y(L) - T + 6} fill="none" stroke="#5d6678" strokeDasharray="5 4" strokeWidth="1"/>
      ${zone && zone.topEx > 0 && html`<rect x=${x0} y=${T} width=${pw} height=${Math.min(zone.topEx, L) * ky} fill=${`url(#hz${id})`}><title>Top exclusion zone</title></rect>`}
      ${zone && zone.botEx > 0 && html`<rect x=${x0} y=${y(Math.max(0, L - zone.botEx))} width=${pw} height=${Math.min(zone.botEx, L) * ky} fill=${`url(#hz${id})`}><title>Bottom exclusion zone</title></rect>`}
      ${arrows}
      ${r && r.qb > 0 && html`<g>${[0.15, 0.38, 0.62, 0.85].map(t => html`<line key=${t} x1=${x0 + pw * t} x2=${x0 + pw * t} y1=${y(L) + 30} y2=${y(L) + 5} stroke=${paper ? '#14804a' : 'var(--ok)'} strokeWidth="2.2" markerEnd=${`url(#ab${id})`}/>`)}
        <text x=${x1 + 12} y=${y(L) + 24} fontSize="12" fill=${ink} fontWeight="600">qb ${fmt(r.qb, 0)} kPa</text></g>`}
      <line x1=${cx} x2=${cx} y1="14" y2=${T - 18} stroke=${paper ? '#0b1f4b' : 'currentColor'} strokeWidth="3" markerEnd=${`url(#ak${id})`}/>
      <text x=${cx + 10} y="26" fontSize="13" fontWeight="700" fill=${ink}>W = ${fmt(E.num(s.load.P), 0)} kN</text>
      <line x1=${x0} x2=${x1} y1=${T - 30} y2=${T - 30} stroke=${mut} strokeWidth="1"/>
      <line x1=${x0} x2=${x0} y1=${T - 36} y2=${T - 24} stroke=${mut}/><line x1=${x1} x2=${x1} y1=${T - 36} y2=${T - 24} stroke=${mut}/>
      <text x=${x0 - 8} y=${T - 26} fontSize="12" textAnchor="end" fill=${ink}>D = ${f(D, 2)} m</text>
      <line x1="590" x2="590" y1=${T} y2=${y(L)} stroke=${mut}/><line x1="584" x2="596" y1=${T} y2=${T} stroke=${mut}/><line x1="584" x2="596" y1=${y(L)} y2=${y(L)} stroke=${mut}/>
      <text transform=${`translate(584 ${(T + y(L)) / 2}) rotate(-90)`} fontSize="12" textAnchor="middle" fill=${ink}>L = ${f(L, 2)} m</text>
    </g>`}
    ${!LD && html`<text x="300" y="300" textAnchor="middle" fill=${mut}>Enter pile length and diameter</text>`}
  </svg>`;
}

/* ---------- borehole log ---------- */
function Borehole({ s }) {
  const layers = E.getLayers(s).filter(l => l.top !== null && l.bot > l.top).sort((a, b) => a.top - b.top);
  if (!layers.length) return null;
  const bottom = Math.max(...layers.map(l => l.bot)), H = 420, ky = (H - 30) / bottom, y = z => 14 + z * ky, L = E.num(s.L);
  return html`<svg className="bh" viewBox=${`0 0 170 ${H}`} role="img" aria-label="Borehole log" style=${{ width: '100%', height: 'auto', color: 'var(--ink)' }} fontFamily="Red Hat Text, Arial, sans-serif">
    ${layers.map((l, i) => html`<g key=${i}><title>${`${l.type} ${l.top}–${l.bot} m`}</title><rect x="34" y=${y(l.top)} width="44" height=${(l.bot - l.top) * ky} fill=${SOIL_COL[l.type]} stroke="#555" strokeWidth=".6"/>
      <text x="84" y=${y((l.top + l.bot) / 2) + 4} fontSize="11" fill="currentColor">${l.type}</text>
      <text x="28" y=${y(l.top) + 4} fontSize="10.5" textAnchor="end" fill="currentColor">${l.top}</text></g>`)}
    <text x="28" y=${y(bottom) + 4} fontSize="10.5" textAnchor="end" fill="currentColor">${bottom}</text>
    <text x="34" y=${y(bottom) + 16} fontSize="10.5" fill="currentColor">End of borehole</text>
    ${L > 0 && L <= bottom && html`<g><line x1="30" x2="82" y1=${y(L)} y2=${y(L)} stroke="var(--bad)" strokeWidth="2" strokeDasharray="4 3"/><text x="84" y=${y(L) - 4} fontSize="10.5" fill="var(--bad)" fontWeight="600">Toe ${L} m</text></g>`}
  </svg>`;
}

/* ---------- soil profile table ---------- */
function SoilTable({ s, setS, r }) {
  const rowsById = {}; (r?.rows || []).forEach(q => rowsById[q.id] = q);
  const pa = E.num(s.alp.pa) || 101.325;
  const LK = { N: 'N', cu: 'cu', top: 'depth', bot: 'depth' };
  const upd = (i, k, v) => { if (LK[k]) { const L = { ...E.LIM[LK[k]], lo: 0 }; v = clampTyped(L, v); } setS(o => { const ls2 = o.layers.map((l, j) => j === i ? { ...l, [k]: v } : l); return { ...o, layers: ls2 }; }); };
  const add = () => setS(o => { const last = o.layers[o.layers.length - 1]; const top = last ? (E.num(last.bot) ?? 0) : 0; const id = Math.max(0, ...o.layers.map(l => +l.id || 0)) + 1; return { ...o, layers: [...o.layers, { id, type: last?.type || 'Sand', top, bot: top + 3, N: '', cu: '', alphaOv: '' }] }; });
  const del = i => setS(o => ({ ...o, layers: o.layers.filter((_, j) => j !== i) }));
  const pc = E.checkProfile(E.getLayers(s));
  return html`<div className="soil"><div>
    <div className="scroll"><table className="t"><thead><tr><th>#</th><th>Soil type</th><th>Start (m)</th><th>End (m)</th><th>Thick. (m)</th><th>SPT N</th><th>Cu (kPa)</th><th>α</th><th>fs (kPa)</th><th>Qs layer (kN)</th><th></th></tr></thead>
    <tbody>${s.layers.map((l, i) => {
      const q = rowsById[l.id], top = E.num(l.top), bot = E.num(l.bot), cu = E.num(l.cu);
      const coh = E.TYPES[l.type] === 'c', ar = coh && cu > 0 ? E.alphaOR(cu, pa) : null;
      return html`<tr key=${l.id}>
        <td><span className="sw" style=${{ background: SOIL_COL[l.type] }}></span>${i + 1}</td>
        <td><select aria-label=${'Layer ' + (i + 1) + ' soil type'} value=${l.type} onChange=${e => upd(i, 'type', e.target.value)}>${Object.keys(E.TYPES).map(t => html`<option key=${t}>${t}</option>`)}</select></td>
        <td><input aria-label="Start depth" title=${rangeText(E.LIM.depth, "")} type="number" min="0" max=${E.LIM.depth.hi} step="any" inputMode="decimal" value=${l.top} onChange=${e => upd(i, 'top', e.target.value)}/></td>
        <td><input aria-label="End depth" title=${rangeText(E.LIM.depth, "")} type="number" min="0" max=${E.LIM.depth.hi} step="any" inputMode="decimal" value=${l.bot} onChange=${e => upd(i, 'bot', e.target.value)}/></td>
        <td className="n">${top !== null && bot !== null ? f(bot - top, 2) : '—'}</td>
        <td><input aria-label="SPT N" title=${rangeText(E.LIM.N, "")} type="number" min="0" max=${E.LIM.N.hi} step="any" inputMode="decimal" value=${l.N} onChange=${e => upd(i, 'N', e.target.value)}/></td>
        <td><input aria-label="Undrained shear strength" title=${rangeText(E.LIM.cu, "")} type="number" min="0" max=${E.LIM.cu.hi} step="any" inputMode="decimal" value=${l.cu} placeholder=${coh ? '' : 'n/a'} onChange=${e => upd(i, 'cu', e.target.value)}/></td>
        <td className="n">${!coh ? html`<span className="na">n/a (cohesionless)</span>` : ar ? (ar.inRange ? f(ar.alpha, 3) : html`<span className="na">Cu/pa > 2.5</span>`) : '—'}</td>
        <td className="n" title=${q?.note || ''}>${q && q.fs !== null && q.fs !== undefined && (s.method === 'meyerhof' || q.applicable) ? fmt(q.fs, 1) : html`<span className="na">${q?.note ? 'n/a' : '—'}</span>`}</td>
        <td className="n">${q ? (q.len > 0 ? fmt(q.Q, 1) : html`<span className="na">${q.note && s.method === 'alpha' && E.TYPES[l.type] !== 'c' ? 'excluded' : '0 (not along shaft)'}</span>`) : '—'}</td>
        <td><button className="x" title="Remove layer" aria-label=${'Remove layer ' + (i + 1)} onClick=${() => del(i)}>×</button></td></tr>`;
    })}</tbody></table></div>
    <div className="row" style=${{ marginTop: '10px' }}><button className="btn" onClick=${add}>Add layer</button>
      <span className="note">Unit and layer shaft resistances are for the current method (${METHOD[s.method]}) and pile length. α is shown for cohesive layers only; the Alpha method is never applied to cohesionless soils.</span></div>
    ${pc.errors.length > 0 && html`<ul className="msgs">${pc.errors.map((m, i) => html`<li key=${i} className="e">${m}</li>`)}</ul>`}
  </div><${Borehole} s=${s}/></div>`;
}

/* ---------- step-by-step calculation ---------- */
function buildSteps(s, r) {
  if (!r || r.status === 'INVALID' || r.Qult === null) return [];
  const st = [], D = r.D, L = r.L, mey = r.method === 'meyerhof', rows = r.rows.filter(q => q.len > 0);
  st.push({ t: 'Pile base area', g: `D = ${f(D, 3)}\\ \\text{m}`, fo: 'A_b=\\dfrac{\\pi D^2}{4}', sub: `A_b=\\dfrac{\\pi\\times ${f(D, 3)}^2}{4}`, mid: `A_b=\\dfrac{${f(PI * D * D, 4)}}{4}`, res: `A_b=${f(r.Ab, 4)}\\ \\text{m}^2`, i: 'Area of the pile toe that mobilises base resistance.' });
  st.push({ t: 'Pile perimeter', g: `D = ${f(D, 3)}\\ \\text{m}`, fo: 'P=\\pi D', sub: `P=\\pi\\times ${f(D, 3)}`, mid: `P=3.1416\\times ${f(D, 3)}`, res: `P=${f(r.P, 4)}\\ \\text{m}`, i: 'Shaft surface area per metre of embedded length.' });
  if (mey && s.soilMode === 'uniform') st.push({ t: 'Shaft surface area (uniform soil)', g: `D=${f(D, 3)}\\ \\text{m},\\ L=${f(L, 2)}\\ \\text{m}`, fo: 'A_s=\\pi D L', sub: `A_s=\\pi\\times ${f(D, 3)}\\times ${f(L, 2)}`, mid: `A_s=${f(r.P, 4)}\\times ${f(L, 2)}`, res: `A_s=${f(r.P * L, 3)}\\ \\text{m}^2`, i: 'Total shaft area in contact with the soil.' });
  if (mey) {
    const b = r.base;
    st.push({ t: 'Unit shaft resistance', g: `K_s=${b.Ks}\\ \\text{kPa/blow},\\ f_{s,\\max}=${b.fsMax ?? '\\text{none}'}\\ \\text{kPa}${b.Ncap !== null ? `,\\ N\\le ${b.Ncap}` : ''}`, fo: 'f_{s,i}=\\min\\left(K_s\\,N_i,\\ f_{s,\\max}\\right)',
      sub: '\\begin{aligned}' + rows.map(q => `f_{s,${q.i}}&=\\min(${b.Ks}\\times ${q.Ne},\\ ${b.fsMax ?? '\\infty'})`).join('\\\\') + '\\end{aligned}',
      mid: '\\begin{aligned}' + rows.map(q => `f_{s,${q.i}}&=\\min(${f(b.Ks * q.Ne, 1)},\\ ${b.fsMax ?? '\\infty'})`).join('\\\\') + '\\end{aligned}',
      res: '\\begin{aligned}' + rows.map(q => `f_{s,${q.i}}&=${f(q.fs, 1)}\\ \\text{kPa}`).join('\\\\') + '\\end{aligned}',
      i: 'SPT-based unit skin friction for each layer along the shaft, using the bored-pile coefficient (Malaysian practice range). ' + (rows.some(q => q.limited) ? 'Some layers are capped at the limiting value.' : 'No layer reaches the limiting value.') });
  } else {
    const pa = r.base?.pa ?? E.num(s.alp.pa);
    st.push({ t: 'Effective shaft length (exclusion zones)', g: `L=${f(L, 2)}\\ \\text{m},\\ D=${f(D, 3)}\\ \\text{m}`, fo: 'z_{\\text{top}}=1.5\\ \\text{m (input)},\\quad z_{\\text{bot}}=L-k\\,D', sub: `z_{\\text{top}}=${f(r.zone.topEx, 2)},\\quad z_{\\text{bot}}=${f(L, 2)}-${f(r.zone.botEx / D, 2)}\\times ${f(D, 3)}`, mid: `\\text{Shaft resistance counted from } ${f(r.zone.zA, 2)} \\text{ to } ${f(r.zone.zB, 2)}\\ \\text{m}`, res: `L_{\\text{eff}}=${f(Math.max(0, r.zone.zB - r.zone.zA), 2)}\\ \\text{m}`, i: 'O’Neill & Reese (1999) exclude the top 1.5 m and the bottom one diameter of a straight shaft in cohesive soil from side resistance.' });
    st.push({ t: 'Adhesion factor α and unit shaft resistance', g: `p_a=${f(pa, 3)}\\ \\text{kPa}`, fo: '\\alpha=\\begin{cases}0.55 & c_u/p_a\\le 1.5\\\\ 0.55-0.1\\,(c_u/p_a-1.5) & 1.5<c_u/p_a\\le 2.5\\end{cases}\\qquad f_s=\\alpha\\,c_u',
      sub: rows.length ? '\\begin{aligned}' + rows.map(q => q.applicable ? `\\text{L${q.i}: } c_u/p_a&=${f(q.cu, 0)}/${f(pa, 1)}=${f(q.ratio, 3)}\\ \\Rightarrow\\ \\alpha=${f(q.alpha, 3)}${q.alphaSrc === 'manual' ? '\\ (\\text{manual})' : ''}` : `\\text{L${q.i} (${q.type})}&:\\ \\text{not applicable}`).join('\\\\') + '\\end{aligned}' : '\\text{No layer within the effective shaft length}',
      mid: rows.length ? '\\begin{aligned}' + rows.map(q => q.applicable ? `f_{s,${q.i}}&=${f(q.alpha, 3)}\\times ${f(q.cu, 0)}` : `f_{s,${q.i}}&=\\text{—}`).join('\\\\') + '\\end{aligned}' : '-',
      res: rows.length ? '\\begin{aligned}' + rows.map(q => q.applicable ? `f_{s,${q.i}}&=${f(q.fs, 1)}\\ \\text{kPa}` : `f_{s,${q.i}}&=0\\ (\\text{excluded})`).join('\\\\') + '\\end{aligned}' : '-',
      i: 'Undrained (total stress) side resistance in cohesive layers. Cohesionless layers and layers with Cu/pa > 2.5 are not given an α value.' });
  }
  const terms = rows.map(q => `${f(q.fs ?? 0, 1)}\\times ${f(r.P, 3)}\\times ${f(q.len, 2)}`);
  st.push({ t: 'Shaft resistance', g: rows.map(q => `\\Delta L_{${q.i}}=${f(q.len, 2)}`).join(',\\ ') + '\\ \\text{m}', fo: 'Q_s=\\sum f_{s,i}\\,\\pi D\\,\\Delta L_i',
    sub: rows.length ? '\\begin{aligned}' + rows.map((q, k) => `Q_{s,${q.i}}&=${terms[k]}=${f(q.Q, 1)}\\ \\text{kN}`).join('\\\\') + '\\end{aligned}' : 'Q_s=0',
    mid: `Q_s=${rows.map(q => f(q.Q, 1)).join('+') || '0'}`, res: `Q_s=${f(r.Qs, 1)}\\ \\text{kN}`, i: `Shaft resistance supplies ${fmt(r.Qs / r.Qult * 100, 0)}% of the ultimate capacity.` });
  if (r.base?.skipped) {
    st.push({ t: 'Unit base resistance (not calculated)', g: '\\text{Base resistance switched off}', fo: mey ? 'q_b=K_b\\,N_b' : 'q_b=N_c^*\\,c_{u,b}', sub: '\\text{Not needed}', mid: '-', res: 'q_b=0', i: mey ? 'Base resistance is ignored, so Kb and the base SPT N are not needed.' : 'Base resistance is ignored, so the base Cu is not needed.' });
  } else if (mey) {
    const b = r.base;
    st.push({ t: 'Unit base resistance', g: `N_b=${b.Nb}\\ \\text{(${b.src.replace(/[–]/g, '-').replace(/[^\w .,()-]/g, '')})},\\ K_b=${b.Kb}`, fo: 'q_b=K_b\\,N_b', sub: `q_b=${b.Kb}\\times ${b.Nbe}`, mid: `q_b=${f(b.Kb * b.Nbe, 2)}`, res: `q_b=${f(r.qbCalc ?? r.qb, 1)}\\ \\text{kPa}`, i: 'SPT-based unit base resistance with Kb within the published range of 7–60 (Tan et al. 1998; Chang & Broms 1991; Toh et al. 1989).' + (r.base?.excluded ? ' Calculated for information only; base resistance is switched off.' : '') });
  } else if (r.base && !r.base.na) {
    const b = r.base;
    const ncF = b.ncSrc === 'depth' ? `N_c=\\min\\left[6\\left(1+0.2\\times\\dfrac{${f(r.L, 2)}}{${f(r.D, 2)}}\\right),\\ 9\\right]=\\min(${f(6 * (1 + 0.2 * r.L / r.D), 3)},\\ 9)=${f(b.Nc, 3)}` : b.ncSrc === 'manual' ? `N_c=${f(b.Nc, 2)}\\ (\\text{manual})` : `N_c^*=\\min\\left[1.33(\\ln ${f(b.Ir, 1)}+1),\\ 9\\right]=${f(b.Nc, 3)}`;
    st.push({ t: 'Bearing capacity factor and unit base resistance', g: `c_{u,b}=${f(b.cub, 1)}\\ \\text{kPa}\\ \\text{(${b.src.replace(/[–]/g, '-').replace(/[^\w .,()-]/g, '')})}`, fo: b.ncSrc === 'depth' ? 'N_c=6\\left[1+0.2\\left(\\dfrac{L}{D}\\right)\\right]\\le 9,\\quad q_b=N_c\\,c_{u,b}' : 'I_r=\\dfrac{E_u}{3c_u},\\quad N_c^*=1.33\\,(\\ln I_r+1)\\le 9,\\quad q_b=f_D\\,N_c^*\\,c_{u,b}',
      sub: (b.ncSrc !== 'depth' && b.Ir ? `I_r=${f(b.Ir, 1)}\\ (\\text{${b.ncSrc.replace(/[’]/g, "'")}}),\\quad ` : '') + ncF, mid: `f_D=${b.LD < 3 ? `0.667(1+${f(b.LD, 2)}/6)=` : ''}${f(b.fD, 3)},\\quad q_b=${f(b.fD, 3)}\\times ${f(b.Nc, 3)}\\times ${f(b.cub, 1)}${b.qbMax ? `\\le ${b.qbMax}` : ''}`, res: `q_b=${f(r.qbCalc ?? r.qb, 1)}\\ \\text{kPa}`, i: 'Undrained base resistance from the cohesive soil within 2D below the toe.' + (r.base?.excluded ? ' Calculated for information only; base resistance is switched off.' : '') + (b.limited ? ' Governed by the limiting value.' : '') });
  } else {
    st.push({ t: 'Unit base resistance', g: '\\text{Toe in cohesionless soil}', fo: 'q_b=N_c^*\\,c_{u,b}', sub: '\\text{Not applicable}', mid: '-', res: 'q_b=0', i: 'Undrained base resistance cannot be used for a toe in cohesionless soil; use a drained (SPT or β) method for the base.' });
  }
  if (r.base?.excluded) st.push({ t: 'Base resistance (not counted)', g: `q_b=${f(r.qbCalc ?? 0, 1)}\\ \\text{kPa},\\ A_b=${f(r.Ab, 4)}\\ \\text{m}^2`, fo: 'Q_b=q_b\\,A_b', sub: `Q_b=${f(r.qbCalc ?? 0, 1)}\\times ${f(r.Ab, 4)}=${f(r.QbCalc ?? 0, 1)}\\ \\text{kN}`, mid: '\\text{Base resistance switched off}', res: 'Q_b=0\\ \\text{kN}', i: 'Ignored, as Malaysian practice recommends for bored piles unless base cleaning is assured (dry hole, base inspection or base grouting). Switch it on under Pile geometry and load.' });
  else st.push({ t: 'Base resistance', g: `q_b=${f(r.qb, 1)}\\ \\text{kPa},\\ A_b=${f(r.Ab, 4)}\\ \\text{m}^2`, fo: 'Q_b=q_b\\,A_b', sub: `Q_b=${f(r.qb, 1)}\\times ${f(r.Ab, 4)}`, mid: `Q_b=${f(r.qb * r.Ab, 2)}`, res: `Q_b=${f(r.Qb, 1)}\\ \\text{kN}`, i: 'Full base resistance usually needs a toe settlement of several percent of D; it mobilises much later than shaft resistance.' });
  st.push({ t: 'Ultimate bearing capacity', g: `Q_s=${f(r.Qs, 1)},\\ Q_b=${f(r.Qb, 1)}\\ \\text{kN}`, fo: 'Q_{ult}=Q_s+Q_b', sub: `Q_{ult}=${f(r.Qs, 1)}+${f(r.Qb, 1)}`, mid: `Q_{ult}=${f(r.Qs + r.Qb, 2)}`, res: `Q_{ult}=${f(r.Qult, 1)}\\ \\text{kN}`, i: 'Geotechnical ultimate axial compression capacity of a single pile.' });
  const fo = r.fos;
  if (fo.type === 'global') st.push({ t: 'Allowable capacity (global FOS)', g: `F_g=${fo.F}`, fo: FOS_TEX.global, sub: `Q_{allow}=\\dfrac{${f(r.Qult, 1)}}{${fo.F}}`, mid: `Q_{allow}=${f(r.Qult / fo.F, 2)}`, res: `Q_{allow}=${f(r.Qallow, 1)}\\ \\text{kN}`, i: 'One global factor of safety applied to the ultimate capacity.' });
  else if (fo.type === 'separate') st.push({ t: 'Allowable capacity (separate FOS)', g: `F_s=${fo.Fs},\\ F_b=${fo.Fb}`, fo: FOS_TEX.separate, sub: `Q_{allow}=\\dfrac{${f(r.Qs, 1)}}{${fo.Fs}}+\\dfrac{${f(r.Qb, 1)}}{${fo.Fb}}`, mid: `Q_{allow}=${f(r.Qs / fo.Fs, 1)}+${f(r.Qb / fo.Fb, 1)}`, res: `Q_{allow}=${f(r.Qallow, 1)}\\ \\text{kN}`, i: 'Shaft and base resistance factored separately; the base gets the larger factor because it mobilises later and is less reliable.' });
  else st.push({ t: 'Allowable capacity (lesser of two checks)', g: `F_s=${fo.Fs},\\ F_b=${fo.Fb},\\ F_g=${fo.F}`, fo: FOS_TEX.lesser,
    sub: `Q_{allow}=\\min\\left(\\dfrac{${f(r.Qs, 1)}}{${fo.Fs}}+\\dfrac{${f(r.Qb, 1)}}{${fo.Fb}},\\ \\dfrac{${f(r.Qult, 1)}}{${fo.F}}\\right)`,
    mid: `Q_{allow}=\\min\\left(${f(fo.A, 1)},\\ ${f(fo.B, 1)}\\right)`, res: `Q_{allow}=${f(r.Qallow, 1)}\\ \\text{kN}`,
    i: `The ${fo.gov === 'partial' ? 'separate-factor check' : 'global-factor check'} gives the smaller value and governs (Gue, Tan & Liew 2003).` });
  st.push({ t: 'Capacity check and utilisation', g: `W=${f(r.W, 1)}\\ \\text{kN}`, fo: 'U=\\dfrac{W}{Q_{allow}}\\times 100\\%', sub: `U=\\dfrac{${f(r.W, 1)}}{${f(r.Qallow, 1)}}\\times 100\\%`, mid: `U=${f(r.W / r.Qallow, 4)}\\times 100\\%`, res: `U=${f(r.util, 1)}\\%\\ \\Rightarrow\\ \\textbf{${r.status}}`, i: r.status === 'PASS' ? 'The allowable geotechnical capacity meets the working load. This is the axial geotechnical check only, not overall foundation safety.' : 'The allowable capacity is below the working load: increase length or diameter, or review the soil parameters.' });
  return st;
}
function Steps({ s, r }) {
  const st = useMemo(() => buildSteps(s, r), [s, r]);
  if (!st.length) return html`<p className="note">Step-by-step working appears once all inputs are valid.</p>`;
  return html`<div className="steps">${st.map((x, k) => html`<div className="step" key=${k}><h4><em>${k + 1}</em>${x.t}</h4><dl>
    <dt>Given</dt><dd><${Tex} t=${x.g}/></dd><dt>Formula</dt><dd><${Tex} t=${x.fo}/></dd><dt>Substitution</dt><dd><${Tex} t=${x.sub}/></dd>
    <dt>Intermediate</dt><dd><${Tex} t=${x.mid}/></dd><dt>Result</dt><dd><b><${Tex} t=${x.res}/></b></dd><dt>Interpretation</dt><dd>${x.i}</dd></dl></div>`)}</div>`;
}

/* ---------- charts ---------- */
const charts = {};
function ChartBox({ make, dep, h = 290, id, dark, paper }) {
  const ref = useRef(), ch = useRef();
  useEffect(() => {
    if (!window.Chart || !ref.current) return;
    const cfg = make(pal(dark, paper));
    ch.current = new Chart(ref.current, cfg);
    if (id) charts[id] = ch.current;
    return () => { ch.current && ch.current.destroy(); if (id && charts[id] === ch.current) delete charts[id]; ch.current = null; };
  }, [dep, dark, paper]);
  return html`<div className="cbox" style=${{ height: h + 'px' }}><canvas ref=${ref} aria-label="Chart" role="img"></canvas></div>`;
}
function lineCfg(c, { sets, xt, yt, revY, legend = true, tip, xmin, ymin }) {
  return {
    type: 'line', data: { datasets: sets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: 'nearest', intersect: false, axis: revY ? 'y' : 'x' },
      plugins: { legend: { display: legend, labels: { color: c.ink, boxWidth: 12, font: { family: FONT, size: 12 } } },
        tooltip: { callbacks: { label: tip || (x => `${x.dataset.label}: ${fmt(x.parsed.y, 1)}`) } } },
      elements: { point: { radius: 0, hoverRadius: 4 }, line: { borderWidth: 2.2 } },
      scales: {
        x: { type: 'linear', min: xmin, title: { display: true, text: xt, color: c.mut, font: { family: FONT } }, ticks: { color: c.mut }, grid: { color: c.grid } },
        y: { type: 'linear', reverse: !!revY, min: ymin, title: { display: true, text: yt, color: c.mut, font: { family: FONT } }, ticks: { color: c.mut }, grid: { color: c.grid } }
      }
    }
  };
}
const ds = (label, data, color, extra = {}) => ({ label, data, borderColor: color, backgroundColor: color, ...extra });

function capChart(curve, W, kind, srchL) {
  return c => {
    const sets = kind === 'ult'
      ? [ds('Qult', curve.map(p => ({ x: p.L, y: p.Qult })), c.c[5]), ds('Qs (shaft)', curve.map(p => ({ x: p.L, y: p.Qs })), c.c[0], { borderDash: [5, 4] }), ds('Qb (base)', curve.map(p => ({ x: p.L, y: p.Qb })), c.c[2], { borderDash: [2, 3] })]
      : [ds('Qallow', curve.map(p => ({ x: p.L, y: p.Qallow })), c.c[0]), ...(W > 0 && curve.length ? [ds('Working load W', [{ x: curve[0].L, y: W }, { x: curve[curve.length - 1].L, y: W }], c.c[3], { borderDash: [6, 4], borderWidth: 1.6 })] : []),
        ...(srchL ? [ds('Required L', [{ x: srchL, y: 0 }, { x: srchL, y: Math.max(...curve.map(p => p.Qallow || 0)) }], c.c[1], { borderDash: [3, 3], borderWidth: 1.4 })] : [])];
    return lineCfg(c, { sets, xt: 'Pile length L (m)', yt: 'Capacity (kN)', xmin: 0, ymin: 0, tip: x => `${x.dataset.label}: ${fmt(x.parsed.y, 0)} kN at L = ${fmt(x.parsed.x, 2)} m` });
  };
}
function profChart(s, key, label, unit, color) {
  return c => {
    const L = E.getLayers(s).filter(l => l.top !== null && l.bot > l.top && l[key] !== null).sort((a, b) => a.top - b.top);
    const pts = []; L.forEach(l => { pts.push({ x: l[key], y: l.top }, { x: l[key], y: l.bot }); });
    return lineCfg(c, { sets: [ds(label, pts, color === 'a' ? c.c[2] : c.c[0], { fill: false })], xt: `${label}${unit ? ' (' + unit + ')' : ''}`, yt: 'Depth (m)', revY: true, legend: false, xmin: 0, ymin: 0, tip: x => `${label} = ${fmt(x.parsed.x, 0)}${unit ? ' ' + unit : ''} at ${fmt(x.parsed.y, 2)} m` });
  };
}
function alphaChart(s, r) {
  return c => {
    const curve = []; for (let k = 0; k <= 50; k++) { const x = k * 0.05; curve.push({ x, y: E.alphaOR(x * 101.325, 101.325).alpha }); }
    const pa = E.num(s.alp.pa) || 101.325;
    const pts = E.getLayers(s).filter(l => E.TYPES[l.type] === 'c' && l.cu > 0).map(l => { const a = E.alphaOR(l.cu, pa); return { x: l.cu / pa, y: l.alphaOv ?? a.alpha ?? 0.45, lab: `${l.type} ${l.top}–${l.bot} m: Cu ${l.cu} kPa, α ${l.alphaOv !== null ? l.alphaOv + ' (manual)' : a.alpha === null ? 'outside method' : a.alpha.toFixed(3)}` }; });
    const cfg = lineCfg(c, { sets: [ds('O’Neill & Reese (1999)', curve, c.c[5]), { type: 'scatter', label: 'Profile layers', data: pts, borderColor: c.c[0], backgroundColor: c.c[0], pointRadius: 6, pointHoverRadius: 8 }], xt: 'Cu / pa', yt: 'Adhesion factor α', xmin: 0, ymin: 0,
      tip: x => x.raw.lab || `α = ${fmt(x.parsed.y, 3)} at Cu/pa = ${fmt(x.parsed.x, 2)}` });
    cfg.options.scales.y.max = 0.7; cfg.options.scales.x.max = Math.max(3, ...pts.map(p => Math.ceil(p.x)));
    return cfg;
  };
}

/* ---------- pages ---------- */
function KPIs({ r, srch, s }) {
  const v = (x, d = 0) => r && r.status !== 'INVALID' ? fmt(x, d) : '—';
  const fo = r?.fos, fos = !fo || fo.Qallow === null || fo.Qallow === undefined ? '—' : fo.type === 'global' ? fmt(fo.F, 1) : fo.type === 'separate' ? `${fmt(fo.Fs, 1)} / ${fmt(fo.Fb, 1)}` : `${fmt(fo.Fs, 1)} / ${fmt(fo.Fb, 1)} / ${fmt(fo.F, 1)}`;
  return html`<div className="kpis">
    <div className="kpi"><span>Shaft resistance Qs</span><b>${v(r?.Qs)}</b><i>kN</i></div>
    <div className="kpi"><span>Base resistance Qb</span><b>${v(r?.Qb)}</b><i>kN</i></div>
    <div className="kpi"><span>Ultimate capacity Qult</span><b>${v(r?.Qult)}</b><i>kN</i></div>
    <div className="kpi main"><span>Allowable capacity Qallow</span><b>${v(r?.Qallow)}</b><i>kN, for W = ${fmt(E.num(s.load.P), 0)} kN</i></div>
    <div className="kpi"><span>Required pile length L</span><b>${srch?.L ? fmt(srch.L, 1) : '—'}</b><i>${srch?.L ? `m, ${srch.basis === 'ultimate' ? 'Qult ≥ target' : 'Qallow ≥ W'}` : srch?.errors?.length ? 'set search range' : 'not reached in range'}</i></div>
    <div className="kpi"><span>Factor of safety</span><b>${fos}</b><i>${!fo ? '' : fo.type === 'global' ? 'global FOS' : fo.type === 'separate' ? 'separate: shaft / base' : `shaft / base / global; ${fo.gov === 'partial' ? 'separate' : 'global'} governs`}</i></div>
    <div className="kpi st"><span>Capacity check</span><b className=${r?.status}>${r?.status === 'INVALID' ? 'INVALID INPUT' : r?.status}</b><i>${r?.util ? `Utilisation ${fmt(r.util, 1)}%` : 'insufficient input'}</i></div>
  </div>`;
}
function CheckCard({ r }) {
  const u = r?.util, col = r?.status === 'PASS' ? 'var(--ok)' : r?.status === 'FAIL' ? 'var(--bad)' : 'var(--warn)';
  return html`<div className="card"><h3>Capacity adequacy check</h3>
    <div className="row"><${Chip} st=${r.status}/><span className="note">${r.status === 'PASS' ? 'Calculated allowable capacity meets the specified working load.' : r.status === 'FAIL' ? 'Calculated allowable capacity is below the specified working load.' : 'Insufficient or incompatible input data.'}</span></div>
    ${u !== null && u !== undefined && html`<div><div className="row" style=${{ justifyContent: 'space-between', marginBottom: '4px' }}><span className="note">Utilisation = W / Qallow</span><b>${fmt(u, 1)}%</b></div><div className="util"><div style=${{ width: Math.min(100, u) + '%', background: col }}></div></div></div>`}
    <div className="rule"><${Chip} st="PASS"/><span>Q<sub>allow</sub> ≥ W: the allowable capacity is at least the working load (utilisation ≤ 100%).</span>
      <${Chip} st="FAIL"/><span>Q<sub>allow</sub> ${'<'} W: the pile is too short or too small for the load (utilisation ${'>'} 100%).</span>
      <${Chip} st="INVALID"/><span>An input is missing, negative or incompatible (for example, overlapping layers or a pile longer than the borehole), so no capacity can be calculated.</span></div>
    <p className="note" style=${{ marginBottom: 0 }}>PASS refers only to the selected axial geotechnical capacity check, not to overall foundation safety (settlement, structural capacity, group effects, negative skin friction and load tests are not checked).</p>
    <${Msgs} r=${r}/></div>`;
}

/* Formula summary for both methods, with live values from the current inputs */
function FormulaCard({ s }) {
  const rm = useMemo(() => E.compute({ ...s, method: 'meyerhof' }), [s]);
  const ra = useMemo(() => E.compute({ ...s, method: 'alpha' }), [s]);
  const v = (r, x, u, d = 1) => r.status === 'INVALID' || x === null || x === undefined || !isFinite(x) ? '—' : `${fmt(x, d)} ${u}`;
  const QA = FOS_TEX[s.fos.type] || FOS_TEX.global;
  const vb = (r, x, u) => !s.baseOn && r.status !== 'INVALID' ? 'not counted (base switched off)' : v(r, x, u);
  const M = [
    ['sub', 'Pile geometry (both methods)'],
    ['Base area', 'A_b=\\dfrac{\\pi D^2}{4}', v(rm.Ab ? rm : ra, (rm.Ab ?? ra.Ab), 'm²', 3)],
    ['Perimeter', 'P=\\pi D', v(rm.Ab ? rm : ra, (rm.P ?? ra.P), 'm', 3)],
    ['sub', 'Meyerhof SPT method' + (rm.warnings.some(w => /cohesive layers/.test(w)) ? ' · profile includes clay layers (see method page)' : '')],
    ['Unit shaft resistance', 'f_{s,i}=\\min\\left(K_s N_i,\\ 200\\ \\text{kPa}\\right),\\quad 2.0\\le K_s\\le 2.6,\\ N<150', 'per layer'],
    ['Shaft resistance', 'Q_s=\\sum f_{s,i}\\,\\pi D\\,\\Delta L_i', v(rm, rm.Qs, 'kN')],
    ['Unit base resistance', 'q_b=K_b N_b,\\quad 7\\le K_b\\le 60', vb(rm, rm.qb, 'kPa')],
    ['Base resistance', 'Q_b=q_b\\,A_b', vb(rm, rm.Qb, 'kN')],
    ['Ultimate capacity', 'Q_{ult}=Q_s+Q_b', v(rm, rm.Qult, 'kN')],
    ['Allowable capacity', QA, v(rm, rm.Qallow, 'kN')],
    ['sub', 'Reese & O’Neill Alpha method (cohesive soil)' + (ra.warnings.some(w => /cohesionless/.test(w)) ? ' · sand/gravel layers excluded, partial result only' : '')],
    ['Adhesion factor', '\\alpha=0.55\\ \\ (c_u/p_a\\le1.5);\\quad \\alpha=0.55-0.1\\left(\\tfrac{c_u}{p_a}-1.5\\right)\\ \\ (1.5<c_u/p_a\\le2.5)', 'per layer'],
    ['Unit shaft resistance', 'f_s=\\alpha\\,c_u', 'per layer'],
    ['Effective shaft length', 'z: 1.5\\ \\text{m}\\ \\to\\ L-1D', ra.zone ? `${fmt(Math.max(0, ra.zone.zB - ra.zone.zA), 2)} m` : '—'],
    ['Shaft resistance', 'Q_s=\\sum \\alpha_i\\,c_{u,i}\\,\\pi D\\,\\Delta L_i', v(ra, ra.Qs, 'kN')],
    ['Bearing capacity factor', s.alp.ncMode === 'depth' ? 'N_c=6\\left[1+0.2\\left(\\dfrac{L}{D}\\right)\\right]\\le 9' : 'I_r\\ \\text{from}\\ c_u\\ \\text{(table)},\\quad N_c^*=1.33\\,(\\ln I_r+1)\\le 9', ra.base?.Nc ? fmt(ra.base.Nc, 2) : '—'],
    ['Unit base resistance', 'q_b=N_c^*\\,c_{u,b}', vb(ra, ra.qb, 'kPa')],
    ['Base resistance', 'Q_b=q_b\\,A_b', vb(ra, ra.Qb, 'kN')],
    ['Ultimate capacity', 'Q_{ult}=Q_s+Q_b', v(ra, ra.Qult, 'kN')],
    ['Allowable capacity', QA, v(ra, ra.Qallow, 'kN')],
    ['sub', 'Capacity check (both methods)'],
    ['Utilisation', 'U=\\dfrac{W}{Q_{allow}}\\times 100\\%', v(s.method === 'alpha' ? ra : rm, (s.method === 'alpha' ? ra : rm).util, '%')],
    ['Result', '\\text{PASS if } Q_{allow}\\ge W;\\ \\text{FAIL if } Q_{allow}<W', (s.method === 'alpha' ? ra : rm).status === 'INVALID' ? 'INVALID INPUT' : (s.method === 'alpha' ? ra : rm).status]
  ];
  return html`<div className="card" style=${{ marginTop: '18px' }}><h2>Formulas used</h2>
    <p className="note">Both methods are calculated from the current inputs. The method selected above (${METHOD[s.method]}) drives the KPI cards, the check and the report. A dash means that method cannot be applied to the current inputs (for example, the Alpha method on a sand profile); see its method page for the reason.</p>
    <div className="scroll"><table className="fx"><tbody>${M.map((x, i) => x[0] === 'sub'
      ? html`<tr key=${i} className="sub"><td colSpan="3">${x[1]}</td></tr>`
      : html`<tr key=${i}><td>${x[0]}</td><td><${Tex} t=${x[1]}/></td><td>${x[2]}</td></tr>`)}</tbody></table></div></div>`;
}

function Overview({ s, set, r, srch, dark }) {
  return html`<${React.Fragment}>
    <p className="lead">Live summary for the <b>${METHOD[s.method]}</b>. Change any input below or on the method pages and every value, the cross-section and the check update immediately.</p>
    <${ExampleNote} s=${s}/>
    <${KPIs} r=${r} srch=${srch} s=${s}/>
    <div className="ov">
      <div className="card xs"><h3>Pile cross-section</h3><${CrossSection} s=${s} r=${r} id="xsov"/><p className="note">Blue arrows: unit shaft resistance (length ∝ fs). Green arrows: base resistance. ${s.method === 'alpha' ? 'Red hatching: shaft exclusion zones. ' : ''}Hover a layer for its data.</p></div>
      <div className="stackv">
        <div className="card"><h3>Quick inputs</h3>
          <div className="row"><${Seg} label="Method" value=${s.method} on=${v => set('method', v)} opts=${[['meyerhof', 'Meyerhof (SPT)'], ['alpha', 'Reese & O’Neill (α)']]}/></div>
          <div className="fields">
            <${Num} label="Pile diameter D" unit="m" path="D" s=${s} set=${set} lim="D"/>
            <${Num} label="Pile length L" unit="m" path="L" s=${s} set=${set} lim="L" help="Not deeper than the soil investigation."/>
            <${Num} label="Working load W" unit="kN" path="load.P" s=${s} set=${set} lim="W"/>
            ${s.fos.type === 'separate' ? html`<${Num} label="Shaft FOS, Fs" path="fos.Fs" s=${s} set=${set} lim="Fs" help=${`Base Fb = ${s.fos.Fb}: change on a method page.`}/>` : html`<${Num} label="Global FOS, Fg" path="fos.F" s=${s} set=${set} lim="F"/>`}
          </div><div className="row" style=${{ marginTop: '12px', marginBottom: 0 }}><${Seg} label="Factor of safety approach" value=${s.fos.type || 'global'} on=${v => set('fos.type', v)} opts=${FOS_OPTS}/></div><div>
          </div><${BaseToggle} s=${s} set=${set}/></div>
        <${CheckCard} r=${r}/>
      </div>
    </div>
    <${FormulaCard} s=${s}/>
  <//>`;
}

function GeomCard({ s, set }) {
  return html`<div className="card"><h3>Pile geometry and load</h3><div className="fields">
    <${Num} label="Pile diameter, D" unit="m" path="D" s=${s} set=${set} lim="D"/>
    <${Num} label="Pile length, L" unit="m" path="L" s=${s} set=${set} lim="L" help="Not deeper than the soil investigation."/>
    <${Num} label="Working load, W" unit="kN" path="load.P" s=${s} set=${set} lim="W"/></div><${BaseToggle} s=${s} set=${set}/></div>`;
}
function ResultCard({ r }) {
  return html`<div className="card"><h3>Results</h3>
    <div className="scroll"><table className="t"><tbody>
      ${[['Shaft resistance, Qs', r.Qs, 'kN'], ['Base resistance, Qb', r.Qb, 'kN'], ['Ultimate capacity, Qult', r.Qult, 'kN'], ['Allowable capacity, Qallow', r.Qallow, 'kN'], ['Working load, W', r.W, 'kN'], ['Utilisation', r.util, '%']].map(x => html`<tr key=${x[0]}><td>${x[0]}</td><td className="n"><b>${r.status === 'INVALID' && x[0] !== 'Working load, W' ? '—' : fmt(x[1], 1)}</b></td><td>${x[2]}</td></tr>`)}
    </tbody></table></div><div style=${{ marginTop: '12px' }}><${Chip} st=${r.status}/></div><${Msgs} r=${r}/></div>`;
}
function SoilCard({ s, set, setS, r, uniformFields }) {
  return html`<div className="card"><h3>Soil data</h3>
    <div className="row"><${Seg} label="Soil input" value=${s.soilMode} on=${v => set('soilMode', v)} opts=${[['uniform', 'Uniform soil'], ['profile', 'Multilayer profile']]}/></div>
    ${s.soilMode === 'uniform' ? html`<div className="fields">
      <${Sel} label="Soil type" path="uniform.type" s=${s} set=${set} opts=${Object.keys(E.TYPES).map(t => [t, `${t} (${E.TYPES[t] === 'c' ? 'cohesive' : 'cohesionless'})`])}/>
      <${Num} label="Soil investigation depth" unit="m" path="uniform.depth" s=${s} set=${set} lim="depth" help="Pile length may not exceed this depth."/>
      ${uniformFields}</div>` : html`<${SoilTable} s=${s} setS=${setS} r=${r}/>`}
  </div>`;
}
const FOS_OPTS = [['global', 'Global FOS'], ['separate', 'Separate FOS'], ['lesser', 'Both (lesser)']];
const FOS_TEX = {
  global: 'Q_{allow}=\\dfrac{Q_{ult}}{F_g}',
  separate: 'Q_{allow}=\\dfrac{Q_s}{F_s}+\\dfrac{Q_b}{F_b}',
  lesser: 'Q_{allow}=\\min\\left(\\dfrac{Q_s}{F_s}+\\dfrac{Q_b}{F_b},\\ \\dfrac{Q_{ult}}{F_g}\\right)'
};
const FOS_NOTE = {
  global: 'One factor applied to the total ultimate capacity.',
  separate: 'Shaft and base each get their own factor, because base resistance is less reliable and mobilises later.',
  lesser: 'Malaysian practice (Gue, Tan & Liew 2003): both checks are made and the smaller allowable capacity is used.'
};
const fosLabel = fo => !fo ? '—' : fo.type === 'global' ? `Global ${fo.F}` : fo.type === 'separate' ? `Shaft ${fo.Fs}, base ${fo.Fb}` : `Shaft ${fo.Fs}, base ${fo.Fb}, global ${fo.F} (lesser)`;
function FosCard({ s, set, r }) {
  const fo = r?.fos, t = s.fos.type || 'global';
  return html`<div className="card"><h3>Factor of safety</h3>
    <div className="row"><${Seg} label="Factor of safety approach" value=${t} on=${v => set('fos.type', v)} opts=${FOS_OPTS}/></div>
    <p className="note" style=${{ marginTop: 0 }}>${FOS_NOTE[t]} <${Tex} t=${FOS_TEX[t]}/></p>
    <div className="fields">
      ${t !== 'global' && html`<${Num} label="Shaft FOS, Fs" path="fos.Fs" s=${s} set=${set} lim="Fs"/>`}
      ${t !== 'global' && html`<${Num} label="Base FOS, Fb" path="fos.Fb" s=${s} set=${set} lim="Fb"/>`}
      ${t !== 'separate' && html`<${Num} label="Global FOS, Fg" path="fos.F" s=${s} set=${set} lim="F"/>`}
    </div>
    ${t === 'lesser' && fo && fo.Qallow !== null && fo.A !== undefined && html`<p className="note">Separate check ${fmt(fo.A, 0)} kN, global check ${fmt(fo.B, 0)} kN: the <b>${fo.gov === 'partial' ? 'separate-factor' : 'global-factor'}</b> check governs.</p>`}
    <p className="note" style=${{ marginBottom: 0 }}>Minimum values (Gue, Tan & Liew 2003): Fs 1.5, Fb 3.0, Fg 2.0. Higher values may be required by the project specification.</p></div>`;
}
function BaseToggle({ s, set }) {
  return html`<label className="tog"><input type="checkbox" id="f-baseOn" checked=${!!s.baseOn} onChange=${e => set('baseOn', e.target.checked)}/>
    <span><b>Count base resistance (Qb)</b><small>${s.baseOn ? 'Counted. Use only where base cleaning is assured: dry hole, base inspection or base grouting.' : 'Ignored (Qb = 0), as Malaysian practice recommends for bored piles unless base cleaning is assured.'}</small></span></label>`;
}

function MeyerhofPage({ s, set, setS, r }) {
  return html`<${React.Fragment}>
    <p className="lead">Meyerhof (1976) related pile shaft and base resistance directly to Standard Penetration Test blow counts. In its SPT form the unit shaft friction is proportional to the average N along the shaft and the unit base resistance to a representative N near the toe, each with an upper limit. <b>Meyerhof’s best-known coefficients were derived for driven piles.</b> Bored piles loosen the surrounding soil and mobilise lower resistance, so this page does not apply driven-pile coefficients. The bored-pile coefficients Ks and Kb are limited to the ranges used in Malaysian practice (Gue, Tan & Liew 2003) and should still be confirmed by project load tests.</p>
    <${ExampleNote} s=${s}/>
    <div className="grid g2">
      <div className="stackv"><${GeomCard} s=${s} set=${set}/>
        <div className="card"><h3>SPT correlation for bored piles</h3>
          <p className="note" style=${{ marginTop: 0 }}>Bored-pile coefficients are limited to the ranges used in Malaysian practice (Gue, Tan & Liew 2003): Ks 2.0–2.6 with fs ≤ 200 kPa (Tan et al. 1998; Chang & Broms 1991), Kb 7–60 (Tan et al. 1998: 7–10; Chang & Broms 1991: 30–45; Toh et al. 1989: 27–60), SPT N below 150 (Chang & Broms 1991). Applied in this calculator: <${Tex} t=${'f_s=\\min(K_s\\,N,\\ f_{s,\\max})'}/> kPa and <${Tex} t=${'q_b=K_b\\,N_b'}/> kPa. Values outside these ranges are capped, with a warning.</p>
          <div className="fields">
            <${Num} label="Shaft coefficient, Ks" unit="kPa/blow" path="mey.Ks" s=${s} set=${set} lim="Ks"/>
            <${Num} label="Base coefficient, Kb" unit="kPa/blow" path="mey.Kb" s=${s} set=${set} lim="Kb" help=${s.baseOn ? null : 'Not needed while base resistance is switched off.'}/>
            <${Num} label="Limit unit shaft resistance" unit="kPa" path="mey.fsMax" s=${s} set=${set} lim="fsMax" help="Blank = 200 kPa."/>
          </div>
        </div>
        <${FosCard} s=${s} set=${set} r=${r}/>
      </div>
      <div className="stackv"><${SoilCard} s=${s} set=${set} setS=${setS} r=${r} uniformFields=${html`<${React.Fragment}><${Num} label="Average shaft SPT N" path="uniform.N" s=${s} set=${set} lim="N"/><${Num} label="Representative base SPT N" path="uniform.Nb" s=${s} set=${set} lim="N" help=${s.baseOn ? null : 'Not needed while base resistance is switched off.'}/><//>`}/>
        <${ResultCard} r=${r}/></div>
    </div>
    <div className="card" style=${{ marginTop: '18px' }}><h2>Step-by-step calculation</h2><br/><${Steps} s=${s} r=${r}/></div>
  <//>`;
}

function AlphaPage({ s, set, setS, r, dark }) {
  const nc = s.alp.ncMode;
  return html`<${React.Fragment}>
    <p className="lead">The Alpha (α) method estimates side resistance in <b>cohesive soil under undrained (short-term) conditions</b> as a fraction of the undrained shear strength: <${Tex} t=${'f_s=\\alpha\\,c_u'}/>. This page implements the drilled-shaft version in <b>O’Neill & Reese (1999), FHWA-IF-99-025</b>: α = 0.55 for Cu/pa ≤ 1.5, reducing linearly to 0.45 at Cu/pa = 2.5; the top 1.5 m and the bottom one diameter are excluded from side resistance; base resistance is <${Tex} t=${'q_b=N_c^*\\,c_u'}/> with <${Tex} t=${'N_c^*=1.33(\\ln I_r+1)\\le 9'}/>. FHWA GEC 10 (2010, 2018) carries the method forward; check the 2018 edition for any project-specific revisions. Cohesionless layers are never assigned an α value.</p>
    <${ExampleNote} s=${s}/>
    <div className="grid g2">
      <div className="stackv"><${GeomCard} s=${s} set=${set}/>
        <div className="card"><h3>Method parameters</h3><div className="fields">
          <${Num} label="Top exclusion zone" unit="m" path="alp.topEx" s=${s} set=${set} lim="topEx"/>
          <${Num} label="Bottom exclusion zone" unit="× D" path="alp.botExD" s=${s} set=${set} lim="botExD"/>
        </div>
        <p className="note">pa = 101.325 kPa (1 atm). Unit resistances are bounded by the method itself: α ≥ 0.45 only up to Cu/pa = 2.5 and Nc* ≤ 9.</p>
        <h3 style=${{ margin: '18px 0 10px' }}>Bearing capacity factor, Nc</h3>
        <div className="row"><${Seg} label="Nc method" value=${nc === 'depth' ? 'depth' : 'table'} on=${v => set('alp.ncMode', v)} opts=${[['table', 'O’Neill & Reese 1999 (Ir)'], ['depth', '6[1 + 0.2(L/D)] ≤ 9']]}/></div>
        ${nc === 'depth' ? html`<p className="note" style=${{ marginTop: 0 }}><${Tex} t=${'N_c=6\\left[1+0.2\\left(\\dfrac{L}{D}\\right)\\right]\\le 9'}/>: depth-factor formula from your course material. It reaches the cap of 9 once L/D ≥ 2.5, whatever the clay strength. Its source is not verified in this calculator; check the reference you use before relying on it.</p>` : html`<p className="note" style=${{ marginTop: 0 }}>Rigidity index Ir is read from the O’Neill & Reese (1999) table for the base Cu; Nc* = 1.33(ln Ir + 1) ≤ 9. Softer clay gives a lower Nc*.</p>`}
        ${nc !== 'depth' && html`<table className="t" style=${{ marginTop: '6px' }}><thead><tr><th>Cu (kPa)</th>${E.IR_TABLE.map(x => html`<th key=${x[0]}>${x[0]}</th>`)}</tr></thead><tbody><tr><td>Ir</td>${E.IR_TABLE.map(x => html`<td key=${x[0]}>${x[1]}</td>`)}</tr><tr><td>Nc*</td>${E.IR_TABLE.map(x => html`<td key=${x[0]}>${f(1.33 * (Math.log(x[1]) + 1), 2)}</td>`)}</tr></tbody></table><p className="note">Linear interpolation between tabulated points; values are not extrapolated below 25 kPa.</p>`}
        </div>
        <${FosCard} s=${s} set=${set} r=${r}/>
      </div>
      <div className="stackv">
        <${SoilCard} s=${s} set=${set} setS=${setS} r=${r} uniformFields=${html`<${React.Fragment}><${Num} label="Undrained shear strength along shaft, Cu" unit="kPa" path="uniform.cu" s=${s} set=${set} lim="cu"/><${Num} label="Cu at pile base" unit="kPa" path="uniform.cub" s=${s} set=${set} lim="cu" help=${s.baseOn ? null : 'Not needed while base resistance is switched off.'}/><//>`}/>
        <div className="card"><h3>Adhesion factor correlation</h3><${ChartBox} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode, s.alp.pa])} dark=${dark} make=${alphaChart(s, r)} h=${260}/><p className="note">Points: cohesive layers of the current profile, α calculated automatically. α is not extrapolated beyond Cu/pa = 2.5 (cohesive intermediate geomaterial).</p></div>
        <${ResultCard} r=${r}/></div>
    </div>
    <div className="card" style=${{ marginTop: '18px' }}><h2>Step-by-step calculation</h2><br/><${Steps} s=${s} r=${r}/></div>
  <//>`;
}

function LengthPage({ s, set, setS, r, srch, curve, mode, setMode, dark }) {
  const sr = srch.result;
  return html`<${React.Fragment}>
    <p className="lead">Mode A checks a chosen pile. Mode B searches for the shortest pile that satisfies the capacity requirement, recalculating shaft and base resistance at every candidate depth through the layered profile. The search never goes below the investigated depth. Method in use: <b>${METHOD[s.method]}</b>.</p>
    <div className="row"><${Seg} label="Mode" value=${mode} on=${setMode} opts=${[['A', 'Mode A: pile capacity'], ['B', 'Mode B: required length']]}/><${Seg} label="Method" value=${s.method} on=${v => set('method', v)} opts=${[['meyerhof', 'Meyerhof'], ['alpha', 'Reese & O’Neill']]}/></div>
    ${mode === 'A' ? html`<div className="grid g2"><div className="stackv"><${GeomCard} s=${s} set=${set}/><${FosCard} s=${s} set=${set} r=${r}/></div><div className="stackv"><${ResultCard} r=${r}/></div></div>
      <details className="more card" style=${{ marginTop: '18px' }}><summary>Step-by-step calculation</summary><${Steps} s=${s} r=${r}/></details>`
    : html`<div className="grid g2">
      <div className="stackv"><div className="card"><h3>Requirement</h3>
        <div className="row"><${Seg} label="Capacity basis" value=${s.search.basis} on=${v => set('search.basis', v)} opts=${[['working', 'Working load (Qallow ≥ W)'], ['ultimate', 'Target ultimate (Qult ≥ Qt)']]}/></div>
        <div className="fields">
          ${s.search.basis === 'working' ? html`<${Num} label="Working load, W" unit="kN" path="load.P" s=${s} set=${set} lim="W" help="Service load; compared with Qallow = capacity ÷ FOS."/>` : html`<${Num} label="Target ultimate load, Qt" unit="kN" path="search.Qt" s=${s} set=${set} lim="W" help="Factored or ultimate demand; compared with Qult, no FOS applied."/>`}
          <${Num} label="Pile diameter, D" unit="m" path="D" s=${s} set=${set} lim="D"/>
          <${Num} label="Minimum search depth" unit="m" path="search.Lmin" s=${s} set=${set} lim="depth"/>
          <${Num} label="Maximum search depth" unit="m" path="search.Lmax" s=${s} set=${set} lim="depth"/>
          <${Num} label="Search increment" unit="m" path="search.step" s=${s} set=${set} lim="step"/>
        </div></div>
        ${s.search.basis === 'working' && html`<${FosCard} s=${s} set=${set} r=${r}/>`}
      </div>
      <div className="stackv"><div className="card"><h3>Minimum theoretical pile length</h3>
        ${srch.L ? html`<div className="big">${fmt(srch.L, 2)} m</div>
          <p className="note">${srch.basis === 'ultimate' ? `Qult = ${fmt(sr.Qult, 0)} kN ≥ Qt = ${fmt(srch.target, 0)} kN` : `Qallow = ${fmt(sr.Qallow, 0)} kN ≥ W = ${fmt(srch.target, 0)} kN`} (Qs ${fmt(sr.Qs, 0)} kN, Qb ${fmt(sr.Qb, 0)} kN). Theoretical minimum to the nearest ${s.search.step} m; round up for construction.</p>
          <button className="btn pri" onClick=${() => set('L', String(srch.L))}>Use L = ${fmt(srch.L, 2)} m as the design length</button>`
          : html`<div className="big INVALID" style=${{ fontSize: '30px' }}>Not achieved</div>`}
        <${Msgs} r=${srch}/>
        ${sr && html`<${Msgs} r=${{ errors: [], warnings: sr.warnings }}/>`}
      </div>
      <div className="card"><h3>Allowable capacity versus depth</h3><${ChartBox} dep=${JSON.stringify([curve, s.load.P, srch.L])} dark=${dark} make=${capChart(curve, E.num(s.load.P), 'allow', srch.L)}/></div></div>
    </div>`}
    ${s.soilMode === 'profile' ? html`<div className="card" style=${{ marginTop: '18px' }}><h3>Soil profile</h3><${SoilTable} s=${s} setS=${setS} r=${r}/></div>` : html`<p className="note">Uniform soil is in use; edit it on the method page.</p>`}
  <//>`;
}

function GraphsPage({ s, r, curve, dark }) {
  const Lc = E.num(s.L);
  const dCurve = useMemo(() => { const out = []; for (let d = 0.3; d <= 2.5001; d += 0.05) { const q = E.compute({ ...s, D: +d.toFixed(2) }); if (q.Qult !== null) out.push({ x: +d.toFixed(2), u: q.Qult, a: q.Qallow }); } return out; }, [s]);
  const ft = s.fos.type || 'global';
  const fCurve = useMemo(() => {
    if (!r || r.Qult === null || !r.fos || r.fos.Qallow === null) return []; const fo = r.fos, out = [];
    for (let F = ft === 'separate' ? 1.5 : 2.0; F <= 4.0001; F += 0.1) { const y = ft === 'global' ? r.Qult / F : ft === 'separate' ? r.Qs / F + r.Qb / fo.Fb : Math.min(r.Qs / fo.Fs + r.Qb / fo.Fb, r.Qult / F); out.push({ x: +F.toFixed(1), y }); }
    return out;
  }, [r, ft]);
  const bars = useMemo(() => { const n = curve.length; if (!n) return []; const k = Math.max(1, Math.round(n / 10)); return curve.filter((_, i) => i % k === k - 1 || i === n - 1); }, [curve]);
  const card = (t, body, note, how) => html`<div className="card"><h3>${t}</h3>${body}${how && html`<p className="how"><b>How to read:</b> ${how}</p>`}${note && html`<p className="note">${note}</p>`}</div>`;
  return html`<${React.Fragment}>
    <p className="lead">All curves are recalculated from the current inputs (${METHOD[s.method]}). Capacity-versus-depth curves re-evaluate the base resistance at each depth from the layer at that depth. Hover for values.</p>
    <div className="grid g2">
      ${card('Pile length versus ultimate capacity', html`<${ChartBox} dep=${JSON.stringify(curve)} dark=${dark} make=${capChart(curve, null, 'ult')}/>`, 'Qult = Qs + Qb; steps show the base moving into a new layer.', 'The horizontal axis is pile length and the vertical axis is capacity. Each line shows how much the soil can carry if the pile stops at that depth. The dashed blue line is shaft friction, the dotted line is base resistance (flat at zero while the base is switched off), and the solid line is their total.')}
      ${card('Pile length versus allowable capacity', html`<${ChartBox} dep=${JSON.stringify([curve, s.load.P])} dark=${dark} make=${capChart(curve, E.num(s.load.P), 'allow')}/>`, null, 'The blue line is the safe (allowable) capacity after the factors of safety; the red dashed line is your working load W. Where blue crosses above red is the shortest pile that PASSES. Left of the crossing is FAIL, right of it is PASS.')}
      ${card('Pile diameter versus bearing capacity', html`<${ChartBox} dep=${JSON.stringify(dCurve)} dark=${dark} make=${c => lineCfg(c, { sets: [ds('Qult', dCurve.map(p => ({ x: p.x, y: p.u })), c.c[5]), ds('Qallow', dCurve.map(p => ({ x: p.x, y: p.a })), c.c[0])], xt: 'Pile diameter D (m)', yt: 'Capacity (kN)', ymin: 0, tip: x => `${x.dataset.label}: ${fmt(x.parsed.y, 0)} kN at D = ${fmt(x.parsed.x, 2)} m` })}/>`, `At the current length L = ${fmt(Lc, 2)} m.`, 'Keeps the length fixed and changes only the diameter. A bigger pile has more shaft area (and base area), so capacity rises. Use it to see whether a larger diameter is a better fix than a longer pile.')}
      ${card('Factor of safety versus allowable capacity', html`<${ChartBox} dep=${JSON.stringify([fCurve, s.load.P, ft])} dark=${dark} make=${c => lineCfg(c, { sets: [ds(ft === 'lesser' ? 'Qallow (lesser of two checks)' : 'Qallow', fCurve, c.c[0]), ...(E.num(s.load.P) > 0 && fCurve.length ? [ds('Working load W', [{ x: fCurve[0].x, y: E.num(s.load.P) }, { x: 4, y: E.num(s.load.P) }], c.c[3], { borderDash: [6, 4], borderWidth: 1.6 })] : [])], xt: ft === 'separate' ? 'Shaft factor of safety, Fs' : 'Global factor of safety, Fg', yt: 'Allowable capacity (kN)', ymin: 0, tip: x => `${x.dataset.label}: ${fmt(x.parsed.y, 0)} kN at FOS ${fmt(x.parsed.x, 1)}` })}/>`, ft === 'separate' ? `Separate FOS: base factor held at Fb = ${s.fos.Fb}.` : ft === 'lesser' ? 'Both (lesser): shaft and base factors held at their current values.' : 'Global FOS approach.', 'Shows how the safe capacity falls as you choose a larger global factor of safety. Where the blue curve drops below the red working-load line, that FOS would make the pile FAIL.')}
      ${card('Shaft resistance versus base resistance', html`<${ChartBox} dep=${JSON.stringify(bars)} dark=${dark} make=${c => ({ type: 'bar', data: { labels: bars.map(p => fmt(p.L, 1) + ' m'), datasets: [{ label: 'Qs (shaft)', data: bars.map(p => p.Qs), backgroundColor: c.c[0] }, { label: 'Qb (base)', data: bars.map(p => p.Qb), backgroundColor: c.c[2] }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { labels: { color: c.ink, boxWidth: 12, font: { family: FONT } } }, tooltip: { callbacks: { label: x => `${x.dataset.label}: ${fmt(x.parsed.y, 0)} kN`, footer: it => `Qult ${fmt(it.reduce((a, b) => a + b.parsed.y, 0), 0)} kN` } } }, scales: { x: { stacked: true, title: { display: true, text: 'Pile length', color: c.mut }, ticks: { color: c.mut }, grid: { display: false } }, y: { stacked: true, title: { display: true, text: 'Resistance (kN)', color: c.mut }, ticks: { color: c.mut }, grid: { color: c.grid } } } } })}/>`, r && r.Qult ? `At L = ${fmt(Lc, 2)} m: shaft ${fmt(r.Qs / r.Qult * 100, 0)}%, base ${fmt(r.Qb / r.Qult * 100, 0)}% of Qult.` : null, 'Each bar is one pile length. The blue part is the load carried by friction along the shaft, the orange part the load carried by the base. The bar height is the ultimate capacity. With the base switched off, the bars are all blue.')}
      ${card('SPT N-value versus depth', html`<${ChartBox} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode])} dark=${dark} make=${profChart(s, 'N', 'SPT N', '')}/>`, null, 'A picture of the borehole: depth increases downwards. The further right the line, the harder the soil (more SPT blows). Each vertical step is a new soil layer.')}
      ${card('Undrained shear strength versus depth', html`<${ChartBox} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode])} dark=${dark} make=${profChart(s, 'cu', 'Cu', 'kPa', 'a')}/>`, 'Cohesive layers with Cu entered.', 'Same as the SPT plot but for clay strength. The further right, the stronger the clay. The Alpha method uses these values.')}
      ${card('Alpha factor correlation', html`<${ChartBox} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode, s.alp.pa])} dark=${dark} make=${alphaChart(s, r)}/>`, 'O’Neill & Reese (1999) for drilled shafts.', 'The line is the published rule: α stays at 0.55 for softer clay and drops to 0.45 for very stiff clay. Each dot is one of your clay layers. Its height is the share of Cu used as shaft friction (fs = α × Cu).')}
    </div><//>`;
}

/* ---------- report ---------- */
function inputRows(s, r) {
  const m = s.method, rows = [['Method', METHOD[m]], ['Pile diameter D', `${s.D} m`], ['Pile length L', `${s.L} m`], ['Working load W', `${s.load.P} kN`], ['Soil input', s.soilMode === 'uniform' ? 'Uniform soil' : 'Multilayer profile']];
  if (s.soilMode === 'uniform') { rows.push(['Soil type', s.uniform.type], ['Investigation depth', `${s.uniform.depth} m`]); if (m === 'meyerhof') rows.push(['Average shaft N', s.uniform.N], ['Base N', s.uniform.Nb]); else rows.push(['Shaft Cu', `${s.uniform.cu} kPa`], ['Base Cu', `${s.uniform.cub} kPa`]); }
  if (m === 'meyerhof') rows.push(['Ks (allowed 2.0–2.6)', `${s.mey.Ks} kPa/blow`], ['Kb (allowed 7–60)', `${s.mey.Kb} kPa/blow`], ['fs limit (max 200 kPa)', s.mey.fsMax === '' ? '200 kPa' : `${s.mey.fsMax} kPa`], ['SPT N range', 'below 150']);
  else rows.push(['pa', '101.325 kPa'], ['Top exclusion', `${s.alp.topEx} m`], ['Bottom exclusion', `${s.alp.botExD} × D`], ['Nc determination', s.alp.ncMode === 'depth' ? 'Nc = 6[1 + 0.2(L/D)] ≤ 9 (course formula, source to verify)' : 'Ir from Cu (O’Neill & Reese table), Nc* ≤ 9']);
  rows.push(['Base resistance', s.baseOn ? 'Counted' : 'Ignored (Qb = 0)'], ['FOS approach', (FOS_OPTS.find(o => o[0] === (s.fos.type || 'global')) || FOS_OPTS[0])[1]], ['Factors of safety', fosLabel({ ...s.fos, type: s.fos.type || 'global' })]);
  return rows;
}
const ASSUMPTIONS = s => [
  'Single, vertical, straight-sided bored pile under axial compression; group effects, negative skin friction, cyclic and lateral loads are not considered.',
  'Geotechnical capacity only: settlement, structural (concrete and steel) capacity and constructability are not checked.',
  s.method === 'meyerhof' ? 'Unit resistances follow the linear SPT form fs = Ks·N and qb = Kb·Nb, with Ks limited to 2.0–2.6, fs to 200 kPa and Kb to 7–60 as used in Malaysian bored-pile practice (Gue, Tan & Liew 2003). Driven-pile coefficients are not applied.' : 'Undrained (total stress) analysis in cohesive soil, α from O’Neill & Reese (1999). Cohesionless layers contribute no side resistance under this method; a toe in cohesionless soil gives Qb = 0.',
  s.method === 'alpha' ? (s.alp.ncMode === 'depth' ? 'Base Cu is the thickness-weighted mean from the toe to 2D below the toe. Nc = 6[1 + 0.2(L/D)] ≤ 9 (course formula; source to verify).' : 'Base Cu is the thickness-weighted mean from the toe to 2D below the toe. Nc* = 1.33(ln Ir + 1) ≤ 9, reduced for L/D < 3.') : 'Base N is the N-value of the layer at the toe.',
  ({ global: 'Allowable capacity = Qult / Fg (global FOS approach), Fg ≥ 2.0.', separate: 'Allowable capacity = Qs/Fs + Qb/Fb (separate FOS approach), Fs ≥ 1.5 and Fb ≥ 3.0.', lesser: 'Allowable capacity is the lesser of Qs/Fs + Qb/Fb and Qult/Fg, with Fs ≥ 1.5, Fb ≥ 3.0 and Fg ≥ 2.0.' })[s.fos.type || 'global'] + ' Minimum factors from Gue, Tan & Liew (2003).',
  s.baseOn ? 'Base resistance is counted; this assumes base cleaning is assured (dry hole, base inspection or base grouting).' : 'Base resistance is ignored (Qb = 0), as Malaysian practice recommends for bored piles unless base cleaning is assured.',
  'SPT N-values and Cu are representative design values; their selection, corrections and statistical treatment are the user’s responsibility.',
  'Results are not extrapolated below the investigated depth.'
];
const REFS = [
  ['Meyerhof, G. G. (1976). Bearing capacity and settlement of pile foundations. Journal of the Geotechnical Engineering Division, ASCE, 102(GT3), 197–228.', 'https://ascelibrary.com/doi/10.1061/AJGEB6.0000243', 'Empirical method'],
  ['O’Neill, M. W. and Reese, L. C. (1999). Drilled Shafts: Construction Procedures and Design Methods. FHWA-IF-99-025, Federal Highway Administration.', 'https://rosap.ntl.bts.gov/view/dot/58205', 'Empirical method: edition implemented for α, exclusion zones and Nc*'],
  ['Brown, D. A., Turner, J. P., Castelli, R. J. and Loehr, E. J. (2018). Drilled Shafts: Construction Procedures and Design Methods. FHWA GEC No. 10, FHWA-NHI-18-024.', 'https://rosap.ntl.bts.gov/view/dot/73033', 'Current FHWA manual; check for revisions to the 1999 procedures'],
  ['Brown, D. A., Turner, J. P. and Castelli, R. J. (2010). Drilled Shafts: Construction Procedures and LRFD Design Methods. FHWA GEC No. 10, FHWA-NHI-10-016.', 'https://rosap.ntl.bts.gov/view/dot/40746', 'Earlier GEC 10 edition'],
  ['Gue, S. S., Tan, Y. C. and Liew, S. S. (2003). A brief guide to design of bored piles under axial compression: a Malaysian approach. Gue & Partners Sdn Bhd.', 'https://gnpgroup.com.my/wp-content/uploads/Publication/2003_02.pdf', 'Malaysian practice: SPT coefficient ranges, shaft limit, factors of safety'],
  ['Jabatan Kerja Raya (JKR) Malaysia: foundation design guidelines and project specifications.', 'https://www.jkr.gov.my/', 'Mandatory where specified: not encoded here, no JKR coefficients are used']
];

function ReportPage({ s, set, setS, r, srch, curve, dark, logo, dl, flash }) {
  const [busy, setBusy] = useState('');
  const [csvText, setCsvText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => { if (!confirmReset) return; const t = setTimeout(() => setConfirmReset(false), 5000); return () => clearTimeout(t); }, [confirmReset]);
  const save = async (filename, data) => {
    if (!dl) throw { code: 'unavailable' };
    return dl.save({ filename, data });
  };
  const base = (s.project.name || 'Bored pile').replace(/[^A-Za-z0-9 _.-]/g, '').trim() || 'Bored pile';
  const doCSV = async () => { const t = makeCSV(s, r, curve, srch); setCsvText(''); try { await save(`${base} calculation.csv`, t); flash('CSV saved'); } catch (e) { if (e?.code !== 'declined') { setCsvText(t); flash('Downloads are not available here: CSV shown below to copy'); } } };
  const doPDF = async () => { setBusy('pdf'); try { const blob = await makePDF(s, r, srch, logo); await save(`${base} calculation report.pdf`, blob); flash('PDF saved'); } catch (e) { if (e?.code !== 'declined') flash(e?.code === 'unavailable' || !dl ? 'Downloads are not available in this view' : 'PDF export failed: ' + (e?.message || e?.code || e)); } setBusy(''); };
  const doPrint = () => { Object.values(charts).forEach(c => c.resize()); setTimeout(() => window.print(), 50); };
  return html`<${React.Fragment}>
    <p className="lead">Fill in the project details, then export. <b>Export PDF</b> builds an A4 report with formulas, results and figures. <b>Print report</b> opens your browser’s print dialog for the report below (choose “Save as PDF” to keep a copy). <b>Export CSV</b> saves inputs, soil profile, results and the capacity-depth table.</p>
    <div className="card" style=${{ marginBottom: '18px' }}>
      <div className="fields"><${Txt} label="Project name" path="project.name" s=${s} set=${set}/><${Txt} label="Engineer / preparer" path="project.by" s=${s} set=${set}/><${Txt} label="Calculation date" type="date" path="project.date" s=${s} set=${set}/>
        <${Sel} label="Calculation method" path="method" s=${s} set=${set} opts=${[['meyerhof', METHOD.meyerhof], ['alpha', METHOD.alpha]]}/></div>
      <div className="row" style=${{ marginTop: '16px', marginBottom: 0 }}>
        <button className="btn pri" disabled=${!!busy || !dl} onClick=${doPDF}>${busy === 'pdf' ? 'Building PDF…' : 'Export PDF'}</button>
        <button className="btn" onClick=${doCSV}>Export CSV</button>
        <button className="btn" onClick=${doPrint}>Print report</button>
        <button className="btn" onClick=${() => { setS(example('meyerhof')); flash('Meyerhof example loaded'); }}>Load example: Meyerhof</button>
        <button className="btn" onClick=${() => { setS(example('alpha')); flash('Alpha example loaded'); }}>Load example: Alpha</button>
        <button className=${'btn warn'} onClick=${() => { if (confirmReset) { setS(blank()); setConfirmReset(false); flash('Calculator reset'); } else setConfirmReset(true); }}>${confirmReset ? 'Click again to reset all inputs' : 'Reset calculator'}</button>
      </div>
      ${csvText && html`<div style=${{ marginTop: '12px' }}><div className="row"><button className="btn" onClick=${() => navigator.clipboard?.writeText(csvText).then(() => flash('CSV copied'), () => flash('Select the text and copy it'))}>Copy CSV</button></div><textarea className="out" readOnly value=${csvText} aria-label="CSV export"></textarea></div>`}
    </div>
    <${ReportPaper} s=${s} r=${r} srch=${srch} curve=${curve} logo=${logo}/>
  <//>`;
}

function ReportPaper({ s, r, srch, curve, logo }) {
  const pc = useMemo(() => E.compute(s), [s]);
  const rowsById = {}; (r?.rows || []).forEach(q => rowsById[q.id] = q);
  const layers = E.getLayers(s);
  return html`<div className="paper" id="paper">
    <div className="ph"><div><h1>Bored Pile Design Calculator</h1><div>Axial geotechnical capacity: calculation report</div></div>${logo ? html`<img src=${logo} alt="Organisation logo"/>` : html`<div style=${{ fontWeight: 700, color: '#0b1f4b' }}>IKRAM WORKS SDN. BHD.</div>`}</div>
    <h2>1. Project information</h2>
    <table><tbody>
      <tr><th>Project</th><td>${s.project.name || '—'}</td><th>Date</th><td>${s.project.date || '—'}</td></tr>
      <tr><th>Prepared by</th><td>${s.project.by || '—'}</td><th>Method</th><td>${METHOD[s.method]}</td></tr>
      <tr><th>Organisation</th><td>IKRAM WORKS SDN. BHD.</td><th>Calculator by</th><td>Muhammad Faiz Zarif Bin Mohd Faizal</td></tr>
    </tbody></table>
    ${s.example && html`<p style=${{ fontSize: '12.5px', color: '#8a5a00' }}>Example data: illustrative inputs, not project values.</p>`}
    <h2>2. Input parameters</h2>
    <table><tbody>${inputRows(s, r).map((x, i) => html`<tr key=${i}><th style=${{ width: '40%' }}>${x[0]}</th><td>${String(x[1] ?? '—')}</td></tr>`)}</tbody></table>
    <h2>3. Soil profile</h2>
    <table><thead><tr><th>#</th><th>Soil type</th><th>Start (m)</th><th>End (m)</th><th>Thick. (m)</th><th>N</th><th>Cu (kPa)</th><th>α</th><th>fs (kPa)</th><th>Qs (kN)</th></tr></thead>
      <tbody>${layers.map((l, i) => { const q = rowsById[l.id] || {}; return html`<tr key=${i}><td>${i + 1}</td><td>${l.type}</td><td className="n">${l.top ?? '—'}</td><td className="n">${l.bot ?? '—'}</td><td className="n">${l.top !== null && l.bot !== null ? f(l.bot - l.top, 2) : '—'}</td><td className="n">${l.N ?? '—'}</td><td className="n">${l.cu ?? '—'}</td><td className="n">${q.alpha ? f(q.alpha, 3) : '—'}</td><td className="n">${q.fs !== null && q.fs !== undefined && (s.method === 'meyerhof' || q.applicable) ? fmt(q.fs, 1) : '—'}</td><td className="n">${q.len > 0 ? fmt(q.Q, 1) : '—'}</td></tr>`; })}</tbody></table>
    <h2>4. Formulas and step-by-step calculation</h2>
    <${Steps} s=${s} r=${r}/>
    <h2>5. Results</h2>
    <table><tbody>
      ${[['Shaft resistance Qs', r.Qs, 'kN'], ['Base resistance Qb', r.Qb, 'kN'], ['Ultimate capacity Qult', r.Qult, 'kN'], ['Allowable capacity Qallow', r.Qallow, 'kN'], ['Working load W', r.W, 'kN'], ['Utilisation', r.util, '%'], ['Required length (' + (srch.basis === 'ultimate' ? 'Qult ≥ ' + srch.target + ' kN' : 'Qallow ≥ W') + ')', srch.L, 'm']].map(x => html`<tr key=${x[0]}><th style=${{ width: '50%' }}>${x[0]}</th><td className="n">${fmt(x[1], x[2] === 'm' ? 2 : 1)}</td><td>${x[2]}</td></tr>`)}
      <tr><th>Capacity check</th><td colSpan="2" className=${'st ' + r.status}>${r.status === 'INVALID' ? 'INVALID INPUT' : r.status}</td></tr>
    </tbody></table>
    <p style=${{ fontSize: '12.5px' }}>PASS refers only to the selected axial geotechnical capacity check, not overall foundation safety.</p>
    ${(r.errors.length + r.warnings.length) > 0 && html`<ul style=${{ fontSize: '12.5px' }}>${[...r.errors, ...r.warnings].map((m, i) => html`<li key=${i}>${m}</li>`)}</ul>`}
    <h2>6. Graphs and pile cross-section</h2>
    <div className="figs">
      <div><b>Pile cross-section</b><${CrossSection} s=${s} r=${r} paper=${true} id="xsrep"/></div>
      <div><b>Capacity versus pile length</b><${ChartBox} id="rep-cap" paper=${true} dep=${JSON.stringify(curve)} make=${capChart(curve, null, 'ult')} h=${240}/>
        <b style=${{ marginTop: '10px' }}>Allowable capacity versus pile length</b><${ChartBox} id="rep-allow" paper=${true} dep=${JSON.stringify([curve, s.load.P, srch.L])} make=${capChart(curve, E.num(s.load.P), 'allow', srch.L)} h=${240}/></div>
      <div><b>${s.method === 'meyerhof' ? 'SPT N versus depth' : 'Cu versus depth'}</b><${ChartBox} id="rep-prof" paper=${true} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode, s.method])} make=${s.method === 'meyerhof' ? profChart(s, 'N', 'SPT N', '') : profChart(s, 'cu', 'Cu', 'kPa', 'a')} h=${240}/></div>
      ${s.method === 'alpha' && html`<div><b>Adhesion factor correlation</b><${ChartBox} id="rep-alpha" paper=${true} dep=${JSON.stringify([s.layers, s.uniform, s.soilMode, s.alp.pa])} make=${alphaChart(s, r)} h=${240}/></div>`}
    </div>
    <h2>7. Assumptions and limitations</h2>
    <ul>${ASSUMPTIONS(s).map((a, i) => html`<li key=${i}>${a}</li>`)}</ul>
    <h2>8. Engineering references</h2>
    <ul>${REFS.map((x, i) => html`<li key=${i}>${x[0]} <a href=${x[1]}>${x[1]}</a></li>`)}</ul>
    <div className="dis"><b>Disclaimer.</b> ${DISCLAIMER}</div>
  </div>`;
}

/* ---------- exports ---------- */
function makeCSV(s, r, curve, srch) {
  const q = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const L = []; const row = (...a) => L.push(a.map(q).join(','));
  row('Bored Pile Design Calculator: calculation export'); row('Project', s.project.name); row('Prepared by', s.project.by); row('Date', s.project.date); row('Method', METHOD[s.method]); row('');
  row('Input parameter', 'Value'); inputRows(s, r).forEach(x => row(x[0], x[1])); row('');
  row('Layer', 'Soil type', 'Start (m)', 'End (m)', 'Thickness (m)', 'SPT N', 'Cu (kPa)', 'alpha', 'Counted length (m)', 'fs (kPa)', 'Qs layer (kN)', 'Note');
  const byId = {}; (r.rows || []).forEach(x => byId[x.id] = x);
  E.getLayers(s).forEach((l, i) => { const x = byId[l.id] || {}; row(i + 1, l.type, l.top, l.bot, l.top !== null && l.bot !== null ? (l.bot - l.top).toFixed(2) : '', l.N ?? '', l.cu ?? '', x.alpha ? x.alpha.toFixed(3) : '', x.len !== undefined ? x.len.toFixed(2) : '', x.fs !== null && x.fs !== undefined ? x.fs.toFixed(2) : '', x.Q !== undefined ? x.Q.toFixed(2) : '', x.note || ''); });
  row('');
  row('Result', 'Value', 'Unit');
  [['Ab', r.Ab, 'm2'], ['Perimeter', r.P, 'm'], ['Qs', r.Qs, 'kN'], ['qb', r.qb, 'kPa'], ['Qb', r.Qb, 'kN'], ['Qult', r.Qult, 'kN'], ['Qallow', r.Qallow, 'kN'], ['Working load', r.W, 'kN'], ['Utilisation', r.util, '%'], ['Status', r.status, ''], ['Required length', srch.L, 'm']].forEach(x => row(x[0], typeof x[1] === 'number' ? x[1].toFixed(3) : (x[1] ?? ''), x[2]));
  [...r.errors, ...r.warnings].forEach(m => row('Message', m));
  row(''); row('L (m)', 'Qs (kN)', 'Qb (kN)', 'Qult (kN)', 'Qallow (kN)');
  curve.forEach(p => row(p.L, p.Qs.toFixed(2), p.Qb.toFixed(2), p.Qult.toFixed(2), p.Qallow.toFixed(2)));
  row(''); row('Disclaimer', DISCLAIMER);
  return L.join('\r\n');
}

const tex2txt = t => t
  .replace(/\\begin\{aligned\}|\\end\{aligned\}/g, '').replace(/\\begin\{cases\}|\\end\{cases\}/g, '')
  .replace(/\\textbf\{([^}]*)\}/g, '$1').replace(/\\text\{([^}]*)\}/g, '$1').replace(/([_^])\{([^{}]*)\}/g, '$1$2').replace(/([_^])\{([^{}]*)\}/g, '$1$2')
  .replace(/\\dfrac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
  .replace(/\\left|\\right/g, '').replace(/\\pi/g, 'pi').replace(/\\times/g, ' x ').replace(/\\le/g, '<=').replace(/\\ge/g, '>=').replace(/\\Rightarrow/g, '=>')
  .replace(/\\alpha/g, 'alpha').replace(/\\sum/g, 'Sum ').replace(/\\ln/g, 'ln').replace(/\\min/g, 'min').replace(/\\max/g, 'max').replace(/\\infty/g, 'inf').replace(/\\bar /g, '').replace(/\\Delta /g, 'd').replace(/\\%/g, '%')
  .replace(/\\quad|\\qquad|\\,|\\ /g, ' ').replace(/\\\\/g, '\n').replace(/&/g, '').replace(/[{}]/g, '').replace(/\\/g, '').replace(/[ ]{2,}/g, ' ').replace(/[’]/g, "'").replace(/[–—]/g, '-').trim();
const latin = t => String(t ?? '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/α/g, 'alpha').replace(/×/g, 'x').replace(/∝/g, 'prop. to').replace(/…/g, '...').replace(/[^\x00-\xff]/g, '?');

function loadJsPDF() {
  if (window.jspdf) return Promise.resolve();
  return new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/jspdf/jspdf.umd.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('PDF library failed to load')); document.head.appendChild(sc); });
}
function svgToPNG(svg, w = 1200) {
  return new Promise((res, rej) => {
    const c = svg.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.removeAttribute('style');
    const vb = svg.viewBox.baseVal, h = Math.round(w * vb.height / vb.width);
    c.setAttribute('width', w); c.setAttribute('height', h);
    const img = new Image();
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); res({ data: cv.toDataURL('image/jpeg', 0.9), w, h }); };
    img.onerror = () => rej(new Error('Cross-section render failed'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
  });
}
function canvasPNG(cv, jpg) { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(cv, 0, 0); return { data: jpg ? o.toDataURL('image/jpeg', 0.9) : o.toDataURL('image/png'), w: o.width, h: o.height }; }

async function makePDF(s, r, srch, logo) {
  await loadJsPDF();
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const M = 15, W = 180; let y = 16;
  const need = h => { if (y + h > 280) { doc.addPage(); y = 16; } };
  const txt = (t, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.size || 9.5); doc.setTextColor(...(o.col || [20, 26, 46])); doc.splitTextToSize(latin(t), o.w || W - (o.x || 0)).forEach(p => { need(5); doc.text(p, M + (o.x || 0), y); y += o.lh || 4.5; }); };
  const head = t => { need(14); y += 3; doc.setFillColor(11, 31, 75); doc.rect(M, y - 5, W, 7.5, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(t, M + 2.5, y); y += 7; };
  const table = (cols, rows, widths) => {
    const draw = (cells, bold) => { const lines = cells.map((c, i) => doc.splitTextToSize(latin(c), widths[i] - 2)); const h = Math.max(...lines.map(l => l.length)) * 3.9 + 2.2; need(h); let x = M; cells.forEach((_, i) => { if (bold) { doc.setFillColor(238, 241, 246); doc.rect(x, y - 3.6, widths[i], h, 'F'); } doc.setDrawColor(201, 209, 223); doc.rect(x, y - 3.6, widths[i], h); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(8.3); doc.setTextColor(20, 26, 46); doc.text(lines[i], x + 1, y); x += widths[i]; }); y += h; };
    if (cols) draw(cols, true); rows.forEach(rw => draw(rw.map(v => String(v ?? '—')), false)); y += 2;
  };
  // header
  if (logo) { try { const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = logo; }); const h = 14, w = Math.min(50, h * im.width / im.height); doc.addImage(logo, 'PNG', M + W - w, y - 6, w, h); } catch (e) { } }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(11, 31, 75); doc.text('BORED PILE DESIGN CALCULATOR', M, y); y += 6;
  txt('Axial geotechnical capacity: calculation report', { col: [86, 98, 126] }); y += 1;
  doc.setDrawColor(11, 31, 75); doc.setLineWidth(0.8); doc.line(M, y, M + W, y); doc.setLineWidth(0.2); y += 5;
  head('1. Project information');
  table(null, [['Project', s.project.name || '-', 'Date', s.project.date || '-'], ['Prepared by', s.project.by || '-', 'Method', METHOD[s.method]], ['Organisation', 'IKRAM WORKS SDN. BHD.', 'Calculator by', 'Muhammad Faiz Zarif Bin Mohd Faizal']], [30, 60, 30, 60]);
  if (s.example) txt('Example data: illustrative inputs, not project values.', { col: [138, 90, 0], size: 8.5 });
  head('2. Input parameters'); table(null, inputRows(s, r).map(x => [x[0], String(x[1] ?? '-')]), [70, 110]);
  head('3. Soil profile');
  const byId = {}; (r.rows || []).forEach(x => byId[x.id] = x);
  table(['#', 'Soil type', 'Start', 'End', 'N', 'Cu (kPa)', 'alpha', 'L used (m)', 'fs (kPa)', 'Qs (kN)'], E.getLayers(s).map((l, i) => { const x = byId[l.id] || {}; return [i + 1, l.type, l.top, l.bot, l.N ?? '-', l.cu ?? '-', x.alpha ? f(x.alpha, 3) : '-', x.len !== undefined ? f(x.len, 2) : '-', x.fs !== null && x.fs !== undefined && (s.method === 'meyerhof' || x.applicable) ? f(x.fs, 1) : '-', x.len > 0 ? f(x.Q, 1) : '-']; }), [8, 26, 14, 14, 12, 18, 16, 20, 22, 30]);
  head('4. Formulas and step-by-step calculation');
  const st = buildSteps(s, r);
  if (!st.length) txt('Inputs are incomplete or invalid; no calculation shown.');
  st.forEach((x, k) => {
    need(20); txt(`${k + 1}. ${x.t}`, { b: true, size: 10, col: [11, 31, 75] });
    [['Given', x.g], ['Formula', x.fo], ['Substitution', x.sub], ['Intermediate', x.mid], ['Result', x.res]].forEach(([lab, t]) => { tex2txt(t).split('\n').filter(Boolean).forEach((ln, j) => { need(5); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3); doc.setTextColor(86, 98, 126); if (!j) doc.text(lab, M + 3, y); txt(ln, { x: 30, size: 8.8, b: lab === 'Result' }); }); });
    doc.setFontSize(8.3); txt('Interpretation: ' + x.i, { x: 3, size: 8.5, col: [86, 98, 126] }); y += 2;
  });
  head('5. Results');
  table(null, [['Shaft resistance Qs', fmt(r.Qs, 1) + ' kN'], ['Base resistance Qb', fmt(r.Qb, 1) + ' kN'], ['Ultimate capacity Qult', fmt(r.Qult, 1) + ' kN'], ['Allowable capacity Qallow', fmt(r.Qallow, 1) + ' kN'], ['Working load W', fmt(r.W, 1) + ' kN'], ['Utilisation', fmt(r.util, 1) + ' %'], ['Required length', srch.L ? fmt(srch.L, 2) + ' m (' + (srch.basis === 'ultimate' ? 'Qult >= ' + srch.target + ' kN' : 'Qallow >= W') + ')' : 'not achieved in search range'], ['Capacity check', r.status === 'INVALID' ? 'INVALID INPUT' : r.status]], [80, 100]);
  txt('PASS refers only to the selected axial geotechnical capacity check, not overall foundation safety.', { size: 8.5 });
  [...r.errors, ...r.warnings].forEach(m => txt('- ' + m, { size: 8.3, col: [138, 90, 0] }));
  head('6. Graphs and pile cross-section');
  const imgs = [];
  const sv = document.getElementById('xsrep'); if (sv) { try { imgs.push(['Pile cross-section', await svgToPNG(sv)]); } catch (e) { } }
  [['rep-cap', 'Capacity versus pile length'], ['rep-allow', 'Allowable capacity versus pile length'], ['rep-prof', s.method === 'meyerhof' ? 'SPT N versus depth' : 'Cu versus depth'], ['rep-alpha', 'Adhesion factor correlation']].forEach(([id, t]) => { const ch = charts[id]; if (ch) imgs.push([t, canvasPNG(ch.canvas, true)]); });
  imgs.forEach(([t, im], k) => { const w = k === 0 ? 105 : 150, h = w * im.h / im.w; need(h + 8); txt(t, { b: true, size: 9 }); doc.addImage(im.data, 'JPEG', M, y, w, h); y += h + 5; });
  head('7. Assumptions and limitations'); ASSUMPTIONS(s).forEach(a => txt('- ' + a, { size: 9 }));
  head('8. Engineering references'); REFS.forEach(x => { txt(x[0] + ' (' + x[2] + ')', { size: 8.8 }); txt(x[1], { size: 8.5, col: [29, 95, 214] }); y += 1; });
  y += 3; need(22); txt('Disclaimer: ' + DISCLAIMER, { b: true, size: 8.8, col: [138, 90, 0] });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(120); doc.text(latin(`Bored Pile Design Calculator | ${s.project.name || ''} | ${s.project.date || ''}`), M, 290); doc.text(`Page ${i} of ${n}`, M + W, 290, { align: 'right' }); }
  return doc.output('blob');
}


function References() {
  return html`<${React.Fragment}>
    <p className="lead">Sources used for the methods in this calculator. Equations, coefficients and limits are only those stated on the method pages; nothing has been added from unverified sources.</p>
    <div className="grid g2">
      <div className="card"><h3>References</h3><ol className="refs">${REFS.map((x, i) => html`<li key=${i}>${x[0]}<span><span className="pill">${x[2]}</span><a href=${x[1]}>${x[1]}</a></span></li>`)}</ol></div>
      <div className="stackv">
        <div className="card"><h3>Empirical methods versus mandatory requirements</h3>
          <p><b>Empirical calculation methods</b> (Meyerhof SPT correlations, the O’Neill & Reese α method) are published estimates calibrated on load-test databases. Their coefficients carry scatter and apply to the soil, construction method and pile type they were derived from.</p>
          <p><b>Mandatory project-specific requirements</b> come from the governing standard (for example MS EN 1997-1 with its Malaysian National Annex, or JKR specifications where the client requires them), the project specification and the approving authority. They set factors of safety or partial factors, testing requirements and acceptance criteria. Where they differ from this calculator, they govern.</p>
          <p className="note">JKR Malaysia requirements are not encoded here. No JKR coefficient, factor or clause is used, because none has been verified for this tool.</p></div>
        <div className="card"><h3>What is verified and what is user-defined</h3>
          <table className="t stack"><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody>
            <tr><td>α = 0.55 for Cu/pa ≤ 1.5; 0.55 − 0.1(Cu/pa − 1.5) to 2.5</td><td>O’Neill & Reese (1999)</td></tr>
            <tr><td>Nc* = 1.33(ln Ir + 1) and Ir table vs Cu</td><td>O’Neill & Reese (1999)</td></tr>
            <tr><td>Exclusion zones: top 1.5 m, bottom 1D</td><td>O’Neill & Reese (1999), editable</td></tr>
            <tr><td>Base limit 3,830 kPa in Alpha example</td><td>Verify against edition used</td></tr>
            <tr><td>Ks 2.0–2.6, fs ≤ 200 kPa, Kb 7–60 (capped)</td><td>Gue, Tan & Liew (2003), Malaysian practice</td></tr>
            <tr><td>FOS minimums: global 2.0, shaft 1.5, base 3.0 (capped)</td><td>Gue, Tan & Liew (2003)</td></tr>
            <tr><td>Exclusion zones not less than 1.5 m and 1D (capped)</td><td>O’Neill & Reese (1999)</td></tr>
          </tbody></table></div>
      </div>
    </div><//>`;
}

/* ---------- app shell ---------- */
function App({ boot }) {
  /* Standalone build: no Claude services are used. Inputs persist in this browser's localStorage. */
  const [s, setS] = useState(() => clean(boot.s) || loadSaved() || example('meyerhof'));
  const [view, setView] = useState(() => routeFromHash() || boot.view || 'overview');
  const [theme, setTheme] = useState(() => ls('bpc-theme') || 'auto');
  const [logo, setLogo] = useState(() => ls('bpc-logo'));
  const [dl] = useState(() => ({ save: nativeSave }));
  const [mode, setMode] = useState(boot.mode || 'B');
  const [toast, setToast] = useState('');
  const [sysDark, setSysDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const viewerTheme = useRef(document.documentElement.getAttribute('data-theme'));
  useEffect(() => { lsSet('bpc-v1', JSON.stringify(s)); }, [s]);
  useEffect(() => { const h = () => { const v = routeFromHash(); if (v) setView(v); }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme: dark)'), h = e => setSysDark(e.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  useEffect(() => { const el = document.documentElement; if (theme === 'auto') { viewerTheme.current ? el.setAttribute('data-theme', viewerTheme.current) : el.removeAttribute('data-theme'); } else el.setAttribute('data-theme', theme); lsSet('bpc-theme', theme); }, [theme]);
  useEffect(() => { document.body.classList.toggle('print-report', view === 'report'); }, [view]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (logo) return; let on = true;
    const tryLoad = srcs => { if (!srcs.length) return; const im = new Image(); im.onload = () => { if (!on) return; const k = Math.min(1, 600 / (im.width || 600)); const c = document.createElement('canvas'); c.width = Math.round((im.width || 600) * k); c.height = Math.round((im.height || 200) * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); setLogo(c.toDataURL('image/png')); }; im.onerror = () => tryLoad(srcs.slice(1)); im.src = srcs[0]; };
    tryLoad(['assets/logo.png', 'assets/logo.svg', 'assets/logo.jpg']);
    return () => { on = false; };
  }, [logo]);
  const set = useCallback((p, v) => setS(o => {
    if (p === 'method' && o.method !== v && o.example && o.example !== v && X[o.example] && JSON.stringify(o.layers) === JSON.stringify(X[o.example].layers)) return example(v);
    return setIn(o, p, v);
  }), []);
  useEffect(() => { if (view === 'meyerhof' && s.method !== 'meyerhof') set('method', 'meyerhof'); if (view === 'reese-oneill' && s.method !== 'alpha') set('method', 'alpha'); }, [view]);
  const dark = theme === 'dark' || (theme === 'auto' && (viewerTheme.current === 'dark' || (!viewerTheme.current && sysDark)));
  const res = useMemo(() => E.compute(s), [s]);
  const srch = useMemo(() => E.search(s), [s]);
  const curve = useMemo(() => E.curve(s), [s]);
  const go = (v, e) => { e && e.preventDefault(); if (v === 'meyerhof') set('method', 'meyerhof'); if (v === 'reese-oneill') set('method', 'alpha'); setView(v); try { history.replaceState(null, '', '#' + v); } catch (x) { location.hash = v; } window.scrollTo(0, 0); };
  const onLogo = e => { const file = e.target.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 600 / im.width); const c = document.createElement('canvas'); c.width = Math.round(im.width * k) || 600; c.height = Math.round(im.height * k) || 200; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/png'); setLogo(d); lsSet('bpc-logo', d); }; im.src = rd.result; }; rd.readAsDataURL(file); };
  const title = ROUTES.find(r => r[0] === view)[1];
  const props = { s, set, setS, r: res, srch, curve, dark };
  return html`<div className="app">
    <header className="side"><div className="hin">
      <div className="brand">
        <label className=${'logo' + (logo ? '' : ' empty')} title="Upload the IKRAM WORKS logo">${logo ? html`<img src=${logo} alt="IKRAM WORKS logo"/>` : html`<span>Add IKRAM WORKS logo</span>`}<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" aria-label="Upload organisation logo" onChange=${onLogo}/>
          ${logo && html`<button className="rm" title="Remove logo" aria-label="Remove logo" onClick=${e => { e.preventDefault(); setLogo(null); lsSet('bpc-logo', null); }}>×</button>`}</label>
        <div className="org">IKRAM WORKS SDN. BHD.<small>Bored pile design calculator</small></div>
      </div>
      <button className=${'hst ' + res.status} onClick=${e => go('overview', e)} title="Capacity check: open Overview" aria-live="polite">
        <b>${res.status === 'INVALID' ? 'INVALID INPUT' : res.status}</b>
        <span>${res.status === 'INVALID' ? 'Check inputs' : `Qallow ${fmt(res.Qallow, 0)} / W ${fmt(res.W, 0)} kN · ${fmt(res.util, 1)}%`}</span></button>
      <nav className="nav" aria-label="Main">${ROUTES.map(([k, t]) => html`<a key=${k} href=${'#' + k} className=${view === k ? 'on' : ''} onClick=${e => go(k, e)}>${t}</a>`)}</nav>
      <div className="themes" role="group" aria-label="Colour theme">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => html`<button key=${k} className=${theme === k ? 'on' : ''} onClick=${() => setTheme(k)}>${t}</button>`)}</div>
    </div></header>
    <main>
      <div className="top"><div className="tt"><h1>${view === 'overview' ? 'Bored Pile Design Calculator' : title}</h1><span>${METHOD[s.method]} · ${s.project.name || 'Untitled project'}</span></div>
        <div className="tools">
          <button className="btn" onClick=${() => { setS(example(s.method === 'alpha' ? 'alpha' : 'meyerhof')); setToast('Example data loaded'); }}>Load example</button></div></div>
      ${view === 'overview' && html`<${Overview} ...${props}/>`}
      ${view === 'meyerhof' && html`<${MeyerhofPage} ...${props}/>`}
      ${view === 'reese-oneill' && html`<${AlphaPage} ...${props}/>`}
      ${view === 'pile-length' && html`<${LengthPage} ...${props} mode=${mode} setMode=${setMode}/>`}
      ${view === 'graphs' && html`<${GraphsPage} ...${props}/>`}
      ${view === 'report' && html`<${ReportPage} ...${props} logo=${logo} dl=${dl} flash=${setToast}/>`}
      ${view === 'references' && html`<${References}/>`}
      <p className="disc"><b>Engineering disclaimer.</b> ${DISCLAIMER}</p>
      <p className="credit">Developed by <b>Muhammad Faiz Zarif Bin Mohd Faizal</b> · IKRAM WORKS SDN. BHD.</p>
    </main>
    ${toast && html`<div role="status" style=${{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', background: '#0b1f4b', color: '#fff', padding: '10px 18px', borderRadius: '8px', zIndex: 20, fontSize: '14.5px', boxShadow: '0 6px 20px rgba(0,0,0,.25)' }}>${toast}</div>`}
  </div>`;
}

const start = d => ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} boot=${d || {}}/>`);
if (!window.React || !window.htm) document.getElementById('root').innerHTML = '<p style="padding:30px">The interface libraries in the vendor folder could not load. Check that all files were uploaded and reload.</p>';
else start({});
}
