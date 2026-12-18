// D319 (Dec 2026): the COVID and flu tracker tab (?view=covid). Every week CDC counts COVID, flu and RSV in hospital
// admissions (NHSN), lab tests (NREVSS), emergency room visits (NSSP), sewer water (NWSS) and death certificates (NCHS),
// and which COVID variants are in sequenced samples. This tab shows those numbers side by side, who has had this season's
// shots (National Immunization Survey), and the vaccine rules and money decisions behind them, with what each side says.
// Data: covid.js (window.TW_COVID), built by tools/money-trail/build_covid.py. Loaded after app.js.
// Text goes in with textContent and charts are SVG built in script, so nothing needs inline styles or inline scripts.
(function () {
  'use strict';
  const C = window.TW_COVID;
  if (!C || typeof setView !== 'function') return;
  const box = document.getElementById('covid-view');
  if (!box) return;
  const M = C.meta, F = C.facts, COL = C.colors;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
  const sv = (tag, attrs, text) => { const d = document.createElementNS(NS, tag); Object.entries(attrs || {}).forEach(([k, v]) => d.setAttribute(k, v)); if (text != null) d.textContent = text; return d; };
  const ext = (text, href) => { const a = el('a', 'bud-src lob-src', text + ' ↗'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const n = x => Number(x).toLocaleString('en-US');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const day = s => { const m = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(s || ''); if (!m) return s || ''; return MON[+m[2] - 1] + (m[3] ? ' ' + (+m[3]) + ',' : '') + ' ' + m[1]; };
  const short = s => { const m = /^(\d{4})-(\d\d)/.exec(s); return m ? MON[+m[2] - 1].slice(0, 3) + ' ' + m[1] : s; };
  const times = (a, b) => { if (!b) return ''; const r = a / b; return r >= 1.15 ? (r >= 1.95 ? r.toFixed(1) + ' times' : Math.round((r - 1) * 100) + '% more than') : r <= 0.87 ? Math.round((1 - r) * 100) + '% less than' : 'about the same as'; };
  const VIR = [['covid', 'COVID'], ['flu', 'Flu'], ['rsv', 'RSV']];

  function section(title, id) { const s = el('section', 'lob-sec cv-sec'); if (id) s.id = id; s.append(el('h4', 'lob-h', title)); return s; }
  function stat(label, big, note, key) { const s = el('div', 'lob-stat cv-stat' + (key ? ' cv-' + key : '')); s.append(el('span', 'lob-box-label', label), el('b', 'lob-stat-n', big)); if (note) s.append(el('small', 'lob-box-note', note)); return s; }
  function sources(list, lead) {
    const p = el('p', 'bud-small cv-srcs'); p.append(document.createTextNode((lead || 'Sources') + ': '));
    list.forEach(([t, u, primary], i) => { if (i) p.append(document.createTextNode(' · ')); p.append(ext((primary ? 'Primary: ' : '') + t, u)); });
    return p;
  }
  function key(list) {
    const k = el('ul', 'cv-key');
    list.forEach(([label, color, dashed]) => { const li = el('li'); const sw = el('i', 'cv-swatch' + (dashed ? ' dashed' : '')); sw.style.borderColor = color; sw.style.background = dashed ? 'transparent' : color; li.append(sw, document.createTextNode(label)); k.append(li); });
    return k;
  }

  // ---- A line chart drawn at the width it is shown at, redrawn when the window size changes.
  // opts: {weeks, lines:[{label, color, values}], fmt(v), unit, shadeFrom (index of first week still filling in)}
  const charts = [];
  function lineChart(opts) {
    const wrap = el('figure', 'cv-chart');
    const plot = el('div', 'cv-plot');
    const read = el('p', 'cv-read'); read.setAttribute('aria-live', 'polite');
    wrap.append(key(opts.lines.map(l => [l.label, l.color])), plot, read);
    const ch = { opts, plot, read };
    charts.push(ch);
    draw(ch);
    // Table view, for screen readers and anyone who wants the numbers.
    const det = el('details', 'cv-table-wrap'); det.append(el('summary', null, 'See the numbers (latest 12 weeks)'));
    const tw = el('div', 'cv-tablewrap'); const tb = el('table', 'cv-table');
    const hr = el('tr'); hr.append(el('th', null, 'Week ending')); opts.lines.forEach(l => hr.append(el('th', null, l.label)));
    const th = el('thead'); th.append(hr); tb.append(th);
    const tbody = el('tbody');
    for (let i = opts.weeks.length - 1; i >= Math.max(0, opts.weeks.length - 12); i--) {
      const tr = el('tr'); tr.append(el('th', null, day(opts.weeks[i]) + (opts.shadeFrom != null && i >= opts.shadeFrom ? ' (still coming in)' : '')));
      opts.lines.forEach(l => tr.append(el('td', null, l.values[i] == null ? 'no data' : opts.fmt(l.values[i]))));
      tbody.append(tr);
    }
    tb.append(tbody); tw.append(tb); det.append(tw); wrap.append(det);
    return wrap;
  }
  function draw(ch) {
    const o = ch.opts, plot = ch.plot;
    const W = Math.max(280, Math.round(plot.clientWidth || box.clientWidth || 640)), H = W < 500 ? 210 : 260;
    const L = W < 500 ? 44 : 56, R = W < 500 ? 12 : 64, T = 12, B = 26;
    const N = o.weeks.length;
    let max = 0; o.lines.forEach(l => l.values.forEach(v => { if (v != null && v > max) max = v; }));
    const step = niceStep(max / 4); const top = Math.max(step, Math.ceil(max / step) * step);
    const x = i => L + (W - L - R) * (N === 1 ? 0 : i / (N - 1));
    const y = v => T + (H - T - B) * (1 - v / top);
    const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'cv-svg', role: 'img', 'aria-label': o.title || 'Line chart' });
    for (let g = 0; g <= top + 1e-9; g += step) {
      svg.append(sv('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), class: 'cv-grid' }));
      svg.append(sv('text', { x: L - 6, y: y(g) + 4, class: 'cv-tick', 'text-anchor': 'end' }, o.fmt(g, true)));
    }
    // About six month labels along the bottom.
    const every = Math.max(1, Math.round(N / (W < 500 ? 4 : 7)));
    let lastLab = -99, lastX = -999;
    o.weeks.forEach((w, i) => {
      const prev = o.weeks[i - 1];
      if (i === 0 || (prev && prev.slice(5, 7) !== w.slice(5, 7))) {
        if (i - lastLab >= every && x(i) - lastX >= 72 && x(i) <= W - R - 20) { svg.append(sv('text', { x: x(i), y: H - 8, class: 'cv-tick', 'text-anchor': i === 0 ? 'start' : 'middle' }, short(w))); lastLab = i; lastX = x(i) + (i === 0 ? 28 : 0); }
      }
    });
    if (o.shadeFrom != null && o.shadeFrom < N) {
      svg.append(sv('rect', { x: x(o.shadeFrom) - 3, y: T, width: Math.max(4, x(N - 1) - x(o.shadeFrom) + 6), height: H - T - B, class: 'cv-shade' }));
    }
    const ends = [];
    o.lines.forEach(l => {
      let d = '', pen = false;
      l.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
      const p = sv('path', { d, class: 'cv-line' }); p.style.stroke = l.color; svg.append(p);
      // Name and latest value at the end of each line (wide screens only; the key above names them on phones).
      let li = l.values.length - 1; while (li > 0 && l.values[li] == null) li--;
      const dot = sv('circle', { cx: x(li), cy: y(l.values[li]), r: 4, class: 'cv-end' }); dot.style.fill = l.color; svg.append(dot);
      if (W >= 500) ends.push([y(l.values[li]) + 4, x(li) + 7, l.label]);
    });
    // Keep the end names from sitting on top of each other.
    ends.sort((a, b) => a[0] - b[0]);
    ends.forEach((e, i) => { if (i && e[0] - ends[i - 1][0] < 14) e[0] = ends[i - 1][0] + 14; svg.append(sv('text', { x: e[1], y: e[0], class: 'cv-endlab' }, e[2])); });
    // Hover: a line follows the pointer and the numbers for that week are written under the chart.
    const cross = sv('line', { x1: 0, x2: 0, y1: T, y2: H - B, class: 'cv-cross' }); cross.style.display = 'none'; svg.append(cross);
    const hit = sv('rect', { x: L, y: T, width: W - L - R, height: H - T - B, class: 'cv-hit' }); svg.append(hit);
    const say = i => {
      ch.read.textContent = 'Week ending ' + day(o.weeks[i]) + ': ' + o.lines.map(l => l.label + ' ' + (l.values[i] == null ? 'no data' : o.fmt(l.values[i]))).join(' · ') + (o.shadeFrom != null && i >= o.shadeFrom ? ' (still coming in)' : '');
    };
    const move = ev => {
      const r = svg.getBoundingClientRect(); const px = (ev.clientX - r.left) * (W / r.width);
      const i = Math.max(0, Math.min(N - 1, Math.round((px - L) / (W - L - R) * (N - 1))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.style.display = ''; say(i);
    };
    hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', () => { cross.style.display = 'none'; say(N - 1); });
    plot.textContent = ''; plot.append(svg); say(N - 1);
  }
  function niceStep(raw) {
    if (!(raw > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(raw))); const f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!box.hidden) charts.forEach(draw); }, 150); });

  // ---- Simple horizontal bars (reuses the Food tracker bar style).
  function bars(rows, cls, top) {
    const max = top || Math.max(1, ...rows.map(r => r[1]));
    const ul = el('ul', 'food-bars cv-bars');
    rows.forEach(([lab, v, shown, color]) => {
      const li = el('li'); li.append(el('span', 'food-bar-label', lab));
      const b = el('span', 'bud-bar food-bar' + (cls ? ' ' + cls : '')), i = el('i'); i.style.width = Math.max(0.5, Math.min(100, 100 * v / max)).toFixed(1) + '%'; if (color) i.style.background = color; b.append(i);
      li.append(b, el('b', 'food-bar-n', shown != null ? shown : n(v)));
      ul.append(li);
    });
    return ul;
  }

  // ---- The page.
  let built = false;
  function render() {
    if (built) { charts.forEach(draw); return; }
    built = true;
    const now = C.now, so = now.since_oct;
    const area = el('div', 'tracker-area cv-area'); box.append(area);
    area.append(el('p', 'state-lead', 'COVID, flu and RSV across the United States, week by week, from CDC’s own counts: people admitted to hospitals, lab tests that come back positive, emergency room visits, virus levels in sewer water and deaths. Below that: which COVID variants are spreading, how many people have had this season’s shots, and the vaccine rules and money decisions of 2025 and 2026, with what each side says.'));
    const rule = el('div', 'lob-rule');
    rule.append(el('strong', null, 'How something gets here: '), document.createTextNode('every chart is CDC’s public data, unchanged, for the whole country. Every rule or money decision names who made it, the official record, and at least two sources. Where people disagree, both sides are given in their own words. CDC numbers for the newest weeks change as late reports come in.'));
    area.append(rule);

    const ya = now.year_ago;
    const stats = el('div', 'lob-stats');
    stats.append(stat('Flu: new hospital patients', n(now.hosp[1]), 'Week ending ' + day(now.week) + '. ' + cap(times(now.hosp[1], ya[2])) + ' the same week last year (' + n(ya[2]) + ').', 'flu'));
    stats.append(stat('COVID: new hospital patients', n(now.hosp[0]), 'Same week. ' + cap(times(now.hosp[0], ya[1])) + ' a year ago (' + n(ya[1]) + '). The record was ' + n(now.covid_peak[1]) + ' in one week (' + day(now.covid_peak[0]) + ').', 'covid'));
    stats.append(stat('RSV: new hospital patients', n(now.hosp[2]), 'Same week. ' + cap(times(now.hosp[2], ya[3])) + ' a year ago (' + n(ya[3]) + ').', 'rsv'));
    const V = C.variants, lp = V.periods[V.periods.length - 1], top2 = lp.rows.slice(0, 2);
    const pjRow = lp.rows.find(r => r[0] === V.lineage);
    stats.append(stat('COVID variant ' + V.lineage, (pjRow ? pjRow[1] : 0) + '%', 'of U.S. samples CDC sequenced in the 4 weeks to ' + day(lp.end) + ' (CDC range ' + (pjRow ? pjRow[2] + ' to ' + pjRow[3] : '?') + '%). ' + top2[0][0] + ' had ' + top2[0][1] + '%.'));
    area.append(stats);
    const lead = el('p', 'prm-head cv-lead');
    lead.textContent = 'Since October 1, hospitals have reported ' + n(so.flu[0]) + ' flu admissions, against ' + n(so.flu[1]) + ' over the same weeks last year, and ' + n(so.covid[0]) + ' COVID admissions, against ' + n(so.covid[1]) + '. Flu is rising weeks earlier than it did last year. COVID is a little higher than last year but far below earlier winters.';
    area.append(lead);
    const jump = el('nav', 'cv-jump'); jump.setAttribute('aria-label', 'Sections on this page');
    [['cv-hosp', 'Hospitals'], ['cv-tests', 'Tests and ER'], ['cv-sewer', 'Sewer water'], ['cv-variants', 'Variants'], ['cv-deaths', 'Deaths'], ['cv-shots', 'Shots'], ['cv-policy', 'Vaccine rules'], ['cv-money', 'Money'], ['cv-limits', 'Limits']]
      .forEach(([id, t]) => { const a = el('a', 'lob-chip', t); a.href = '#' + id; a.addEventListener('click', ev => { ev.preventDefault(); const s = document.getElementById(id); if (s) s.scrollIntoView({ block: 'start', behavior: 'smooth' }); history.replaceState(null, '', '?view=covid#' + id); }); jump.append(a); });
    area.append(jump);

    // ---- Hospitals.
    const hs = section('People admitted to the hospital each week', 'cv-hosp');
    hs.append(el('p', 'bud-small', 'New patients with a lab-confirmed case, from every U.S. hospital that reports to CDC’s National Healthcare Safety Network. Hospitals have had to report all three viruses since November 1, 2024, so the chart starts then. Move a finger or the pointer over the chart to read any week.'));
    hs.append(lineChart({ title: 'Weekly new hospital admissions for COVID, flu and RSV', weeks: C.hosp.weeks, fmt: v => n(Math.round(v)),
      lines: [{ label: 'COVID', color: COL.covid, values: C.hosp.covid }, { label: 'Flu', color: COL.flu, values: C.hosp.flu }, { label: 'RSV', color: COL.rsv, values: C.hosp.rsv }] }));
    hs.append(el('p', 'bud-small', 'Per 100,000 people that week: COVID ' + now.per100k[0] + ', flu ' + now.per100k[1] + ', RSV ' + now.per100k[2] + '.'));
    area.append(hs);

    // ---- Tests and ER.
    const ts = section('Lab tests that come back positive, and emergency room visits', 'cv-tests');
    ts.append(el('p', 'bud-small', 'Share of tests that were positive in the labs that report to CDC’s National Respiratory and Enteric Virus Surveillance System. More positive tests means more of the virus is going around, even when few people get tested.'));
    ts.append(lineChart({ title: 'Percent of lab tests positive', weeks: C.pos.weeks, fmt: (v, axis) => (axis ? v : v.toFixed(1)) + '%',
      lines: [{ label: 'COVID', color: COL.covid, values: C.pos['COVID-19'] }, { label: 'Flu', color: COL.flu, values: C.pos.Influenza }, { label: 'RSV', color: COL.rsv, values: C.pos.RSV }] }));
    ts.append(el('h5', 'prm-h', 'Share of all emergency room visits'));
    ts.append(el('p', 'bud-small', 'From CDC’s National Syndromic Surveillance Program, which reads emergency room records from most U.S. hospitals.'));
    ts.append(lineChart({ title: 'Percent of emergency room visits', weeks: C.ed.weeks, fmt: (v, axis) => (axis ? v : v.toFixed(1)) + '%',
      lines: [{ label: 'COVID', color: COL.covid, values: C.ed['COVID-19'] }, { label: 'Flu', color: COL.flu, values: C.ed.Influenza }, { label: 'RSV', color: COL.rsv, values: C.ed.RSV }] }));
    area.append(ts);

    // ---- Sewer water.
    const W = C.ww, wl = W.weeks.length - 1;
    const ws = section('Virus levels in sewer water', 'cv-sewer');
    ws.append(el('p', 'bud-small', 'Sewage carries the virus from everyone who is infected, tested or not. CDC’s National Wastewater Surveillance System rates each sewer site from Very Low to Very High against that site’s own normal level. The chart shows the share of reporting sites at High or Very High.'));
    const hiShare = arr => arr.map(c => { const t = c.reduce((a, b) => a + b, 0); return t ? 100 * (c[3] + c[4]) / t : null; });
    ws.append(lineChart({ title: 'Share of sewer sites at High or Very High', weeks: W.weeks, fmt: (v, axis) => Math.round(v) + '%',
      lines: [{ label: 'COVID', color: COL.covid, values: hiShare(W.c) }, { label: 'Flu A', color: COL.flu, values: hiShare(W.f) }, { label: 'RSV', color: COL.rsv, values: hiShare(W.r) }] }));
    ws.append(el('h5', 'prm-h', 'Sites at each level, week ending ' + day(W.weeks[wl])));
    const lev = el('div', 'cv-levels');
    [['COVID', W.c[wl]], ['Flu A', W.f[wl]], ['RSV', W.r[wl]]].forEach(([lab, c]) => {
      const t = c.reduce((a, b) => a + b, 0);
      const row = el('div', 'cv-lev'); row.append(el('b', 'cv-lev-name', lab + ' (' + n(t) + ' sites)'));
      const bar = el('div', 'cv-lev-bar'); bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', lab + ': ' + W.cats.map((k, i) => k + ' ' + c[i]).join(', '));
      c.forEach((v, i) => { const s = el('i', 'cv-l' + i); s.style.width = (100 * v / t).toFixed(2) + '%'; bar.append(s); });
      row.append(bar, el('small', 'cv-lev-n', W.cats.map((k, i) => k + ' ' + n(c[i])).join(' · ')));
      lev.append(row);
    });
    ws.append(lev);
    area.append(ws);

    // ---- Variants.
    const vs = section('Which COVID variants are spreading', 'cv-variants');
    const VF = F.variant;
    vs.append(el('p', 'bud-small', 'CDC sorts the COVID samples that labs sequence into families (lineages). It now reports them in 4-week blocks because few samples are sequenced. Each number has a range; when two numbers are close, CDC cannot say which is bigger.'));
    vs.append(el('h5', 'prm-h', 'Share of U.S. samples, 4 weeks ending ' + day(lp.end) + ' (CDC, published ' + day(lp.published) + ')'));
    vs.append(bars(lp.rows.slice(0, 10).map(r => [r[0] + (r[0] === V.lineage ? ' (the new one)' : ''), r[1], r[1] + '% (' + r[2] + ' to ' + r[3] + ')', r[0] === V.lineage ? COL.covid : null]), 'cv-bar-var', 30));
    vs.append(el('h5', 'prm-h', V.lineage + ' over time, U.S. share'));
    vs.append(bars(V.track.slice(-6).map(([d, v]) => ['4 weeks to ' + day(d), v, v + '%', COL.covid]), 'cv-bar-var', 30));
    const vc = el('article', 'tracker-card bud-row lob-card cv-card'); vc.id = 'cv-pj';
    vc.append(el('span', 'lob-kind cv-kind', 'What WHO says, ' + day(VF.who_date)), el('h3', 'lob-name', VF.title));
    VF.points.forEach(t => vc.append(el('p', 'cv-text', t)));
    const vcase = el('p', 'bud-small'); const ca = el('a', null, 'Case ' + VF.case_no + ': ' + VF.case_title + ' →'); ca.href = VF.case_url; vcase.append(ca); vc.append(vcase);
    vc.append(sources(VF.sources));
    vs.append(vc);
    area.append(vs);

    // ---- Deaths.
    const D = C.deaths;
    const ds = section('Deaths', 'cv-deaths');
    ds.append(el('p', 'bud-small', 'Deaths with COVID or flu written on the death certificate, counted by CDC’s National Center for Health Statistics (as of ' + day(M.deaths_as_of) + '). Certificates arrive weeks late, so the newest ' + M.incomplete_death_weeks + ' weeks (shaded) will go up.'));
    const yrs = Object.keys(D.by_year).sort();
    ds.append(el('h5', 'prm-h', 'COVID deaths by year'));
    ds.append(bars(yrs.map(y => [y + (y === yrs[yrs.length - 1] ? ' (so far)' : ''), D.by_year[y][0], n(D.by_year[y][0]), COL.covid])));
    ds.append(el('h5', 'prm-h', 'Flu deaths by year'));
    ds.append(bars(yrs.map(y => [y + (y === yrs[yrs.length - 1] ? ' (so far)' : ''), D.by_year[y][1], n(D.by_year[y][1]), COL.flu]), null, Math.max(...yrs.map(y => D.by_year[y][0]))));
    ds.append(el('p', 'bud-small', 'Both lists use the same scale, so the bars can be compared. ' + n(D.total_covid) + ' COVID deaths have been recorded since 2020. Flu deaths are usually undercounted on death certificates; CDC’s season estimates, which correct for that, are higher.'));
    const since = D.weeks.findIndex(w => w >= '2025-01-01');
    ds.append(el('h5', 'prm-h', 'Each week since January 2025'));
    ds.append(lineChart({ title: 'Weekly deaths', weeks: D.weeks.slice(since), fmt: v => n(Math.round(v)), shadeFrom: D.weeks.length - since - M.incomplete_death_weeks,
      lines: [{ label: 'COVID', color: COL.covid, values: D.covid.slice(since) }, { label: 'Flu', color: COL.flu, values: D.flu.slice(since) }] }));
    area.append(ds);

    // ---- Shots.
    const S = C.vax;
    const ss = section('Who has had this season’s shots', 'cv-shots');
    ss.append(el('p', 'bud-small', 'Share of people who say they are up to date, from CDC’s National Immunization Survey phone interviews, as of ' + day(S.week) + '. Each number is an estimate with a margin of error (shown after ±).'));
    const LAB = { COVID: 'COVID shot', FLU: 'Flu shot', RSV: 'RSV shot' };
    const order = [['COVID', '18+ years'], ['COVID', '65+ years'], ['COVID', '6 months-17 years'], ['FLU', '18+ years'], ['FLU', '6 months-17 years'], ['RSV', '75+ years'], ['RSV', '50-74 years (high risk)']];
    ss.append(bars(order.map(([v, g]) => { const r = S.rows.find(x => x[0] === v && x[1] === g); return r ? [LAB[v] + ', ages ' + g.replace(' years', '').replace('6 months-17', '6 months to 17').replace('50-74', '50 to 74'), r[2], r[2] + '% ±' + r[3], v === 'COVID' ? COL.covid : v === 'FLU' ? COL.flu : COL.rsv] : null; }).filter(Boolean), null, 100));
    ss.append(el('p', 'bud-small', F.flu.vaccine));
    ss.append(sources(F.flu.sources));
    area.append(ss);

    // ---- Vaccine rules.
    const ps = section('Who decides who gets a shot: 2025 and 2026', 'cv-policy');
    ps.append(el('p', 'bud-small', F.sides.intro));
    const sides = el('div', 'cv-sides');
    F.sides.list.forEach(([who, text, src]) => { const d = el('div', 'cv-side'); d.append(el('b', 'cv-side-h', who), el('p', 'bud-small', text), sources(src)); sides.append(d); });
    ps.append(sides);
    const tl = el('ol', 'cv-timeline');
    F.policy.forEach(e => {
      const li = el('li', 'cv-event'); li.id = 'cv-' + e.id;
      li.append(el('span', 'cv-when', day(e.date)), el('b', 'cv-what', e.title), el('p', 'cv-text', e.text));
      if (e.for) li.append(el('p', 'bud-small cv-for', 'Those who made it say: ' + e.for));
      if (e.against) li.append(el('p', 'bud-small cv-against', 'Critics say: ' + e.against));
      li.append(sources(e.sources));
      tl.append(li);
    });
    ps.append(tl);
    const hc = el('p', 'bud-small cv-link'); const ha = el('a', null, 'Who pays for care, and the Medicare for All debate: the Health care tracker →'); ha.href = '?view=healthcare'; hc.append(document.createTextNode('Vaccine coverage by insurers is tied to these recommendations by law. '), ha); ps.append(hc);
    area.append(ps);

    // ---- Money.
    const ms = section('The money: vaccine research and public health budgets', 'cv-money');
    const ml = el('div', 'lob-cards bud-list cv-grid');
    F.funding.forEach(f => {
      const k = el('article', 'tracker-card bud-row lob-card cv-card'); k.id = 'cv-' + f.id;
      k.append(el('span', 'lob-kind cv-kind', f.who + ', ' + day(f.date)), el('h3', 'lob-name', f.title));
      if (f.amount) k.append(el('b', 'cv-big cv-amount', f.amount));
      k.append(el('p', 'cv-text', f.text));
      if (f.for) k.append(el('p', 'bud-small cv-for', 'Those who made it say: ' + f.for));
      if (f.against) k.append(el('p', 'bud-small cv-against', 'Critics say: ' + f.against));
      k.append(sources(f.sources));
      ml.append(k);
    });
    ms.append(ml);
    area.append(ms);

    // ---- Limits and sources.
    const lim = section('What this tracker cannot show yet', 'cv-limits');
    M.limits.forEach(t => lim.append(el('p', 'bud-small', t)));
    area.append(lim);
    const src = el('p', 'bud-note'); src.append(document.createTextNode('CDC data read ' + day(M.fetched) + ', facts checked ' + day(M.checked) + '. CDC data sets: '));
    M.sources.forEach(([t, u, upd], i) => { if (i) src.append(document.createTextNode(' · ')); src.append(ext(t + (upd ? ' (updated ' + day(upd) + ')' : ''), u)); });
    area.append(src);
    charts.forEach(draw);
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function openId(id) {
    setView('covid');
    const c = document.getElementById(id);
    if (c) { c.classList.add('on'); c.scrollIntoView({ block: 'start' }); setTimeout(() => c.classList.remove('on'), 2400); }
  }
  const base = setView;
  setView = function (v) {
    base(v);
    box.hidden = v !== 'covid';
    if (v === 'covid') { $('#feed-title').textContent = 'The COVID and flu tracker'; $('#feed-sub').textContent = 'COVID, flu and RSV in U.S. hospitals, labs, emergency rooms, sewers and death records, the variants, the shots, and the decisions behind them'; render(); }
  };
  const q = new URLSearchParams(location.search);
  if (q.get('view') === 'covid') {
    setView('covid');
    if (/^#cv-[a-z0-9-]+$/.test(location.hash)) openId(location.hash.slice(1));
  }
})();
