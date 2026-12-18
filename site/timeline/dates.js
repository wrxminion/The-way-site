// Pick a date: who was in office, what Congress voted on and passed, and the money and the economy that month.
// Data: data/dates/*.json, built by tools/timeline/build_dates.py. Text is set with textContent only.
(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const form = $('dayform'), text = $('daytext'), pick = $('daypick'), out = $('dayout'), note = $('daynote');
if (!form || !out) return;
const cache = {};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const OTHER_PLACES = { DC: 'District of Columbia', PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AS: 'American Samoa', MP: 'Northern Mariana Islands', DK: 'Dakota Territory', OL: 'Territory of Orleans', PI: 'Philippines' };
const BILL_WORDS = { hr: ['H.R.', 'house-bill'], s: ['S.', 'senate-bill'], hjres: ['H.J.Res.', 'house-joint-resolution'], sjres: ['S.J.Res.', 'senate-joint-resolution'] };

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') el.textContent = v; else if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const ext = (url, label) => (/^https:\/\//.test(url) ? h('a', { href: url, rel: 'noopener noreferrer', target: '_blank', text: label + ' ↗' }) : h('a', { href: url, text: label }));
async function get(name) {
  if (!(name in cache)) cache[name] = fetch('data/dates/' + name + '.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return cache[name];
}

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
const todayIso = () => { const t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); };
function valid(y, m, d) { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? iso(t) : null; }
// Reads 1964-07-02, 7/2/1964, July 2 1964, 2 July 1964, Jul 2, 1964, or a year alone (gives July 1 of that year).
function parse(s) {
  s = String(s || '').trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1').replace(/,/g, ' ').replace(/\s+/g, ' ');
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return { day: valid(+m[1], +m[2], +m[3]) };
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) return { day: valid(+m[3], +m[1], +m[2]) };
  if ((m = s.match(/^(\d{4})$/))) return { day: valid(+m[1], 7, 1), yearOnly: true };
  const mon = (w) => MONTHS.findIndex((x) => x.toLowerCase().startsWith(w.toLowerCase().slice(0, 3))) + 1;
  if ((m = s.match(/^([a-z]{3,})\.? (\d{1,2}) (\d{4})$/i)) && mon(m[1])) return { day: valid(+m[3], mon(m[1]), +m[2]) };
  if ((m = s.match(/^(\d{1,2}) ([a-z]{3,})\.? (\d{4})$/i)) && mon(m[2])) return { day: valid(+m[3], mon(m[2]), +m[1]) };
  if ((m = s.match(/^([a-z]{3,})\.? (\d{4})$/i)) && mon(m[1])) return { day: valid(+m[2], mon(m[1]), 1), monthOnly: true };
  return { day: null };
}
function long(day) {
  const [y, m, d] = day.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return WEEKDAYS[wd] + ', ' + MONTHS[m - 1] + ' ' + d + ', ' + y;
}
const short = (day) => { const [y, m, d] = day.split('-').map(Number); return MONTHS[m - 1] + ' ' + d + ', ' + y; };
const monthWords = (ym) => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
const addDays = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(Date.UTC(y, m - 1, d + n))); };
const inOffice = (day, s, e) => s <= day && (!e || day < e);
function congressStart(n) { return n <= 73 ? (1789 + 2 * (n - 1)) + '-03-04' : (1789 + 2 * (n - 1)) + '-01-03'; }
function congressOf(day) { const y = +day.slice(0, 4); let n = Math.floor((y - 1789) / 2) + 1; if (day < congressStart(n)) n -= 1; return n; }
const ordinal = (n) => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));

// ---------- money ----------
function dollars(n) {
  const a = Math.abs(n);
  if (a >= 1e12) return '$' + (a / 1e12).toFixed(2) + ' trillion';
  if (a >= 1e9) return '$' + (a / 1e9).toFixed(1) + ' billion';
  if (a >= 1e6) return '$' + (a / 1e6).toFixed(1) + ' million';
  return '$' + Math.round(a).toLocaleString('en-US');
}
function fmt(unit, v) {
  if (v == null) return 'No data';
  if (unit === 'pct') return v.toFixed(1) + '%';
  if (unit === 'usd0') return '$' + Math.round(v).toLocaleString('en-US');
  if (unit === 'usd2') return '$' + v.toFixed(2);
  if (unit === 'usd3') return '$' + v.toFixed(2);
  if (unit === 'busd') return dollars(v * 1e9);
  return String(v);
}
const fyOf = (day) => { const y = +day.slice(0, 4), m = +day.slice(5, 7); return y >= 1977 ? (m >= 10 ? y + 1 : y) : (m >= 7 ? y + 1 : y); };
function fyWords(fy) {
  if (fy >= 1977) return 'October 1, ' + (fy - 1) + ' to September 30, ' + fy;
  if (fy === 1976) return 'July 1, 1975 to June 30, 1976 (plus a three-month transition to the new October start)';
  return 'July 1, ' + (fy - 1) + ' to June 30, ' + fy;
}

// ---------- sections ----------
function card(title, ...kids) { return h('article', { class: 'dcard' }, h('h4', { text: title }), ...kids); }
function src(base, key) { const s = base.sources[key]; return s ? h('p', { class: 'dsrc' }, 'Source: ', ext(s[1], s[0])) : null; }

function partyClass(p) { return /^Democrat/.test(p) ? 'p-d' : /^Republican/.test(p) ? 'p-r' : /^Independent/.test(p) ? 'p-i' : 'p-o'; }
function seatsOn(rows, day, chamber) {
  // Count each seat once. When the dataset lists two people for one seat on the same day (past Congresses list most
  // members for the whole Congress), the seat counts for their party if they share one, otherwise as "changed party".
  const seats = new Map();
  for (const r of rows) {
    if (r[1] !== chamber || !inOffice(day, r[5], r[6])) continue;
    const k = r[2] + '|' + r[3];
    (seats.get(k) || seats.set(k, []).get(k)).push(r);
  }
  const voting = new Map(), extra = [];
  let shared = 0, changed = 0;
  for (const [k, people] of seats) {
    const st = k.split('|')[0];
    if (!STATES[st]) { extra.push(...people); continue; }
    const parties = [...new Set(people.map((p) => p[4]))];
    if (people.length > 1) shared += 1;
    const label = parties.length === 1 ? parties[0] : 'Seat changed party during this Congress';
    if (parties.length > 1) changed += 1;
    voting.set(label, (voting.get(label) || 0) + 1);
  }
  const list = [...voting].sort((a, b) => b[1] - a[1]);
  return { list, total: list.reduce((n, x) => n + x[1], 0), shared, changed, extra };
}
function seatBar(chamberName, s, full) {
  const bar = h('div', { class: 'seatbar', role: 'img', 'aria-label': chamberName + ': ' + s.list.map(([p, n]) => p + ' ' + n).join(', ') });
  for (const [p, n] of s.list) { const seg = h('span', { class: partyClass(p), title: p + ': ' + n }); seg.style.flex = n + ' 1 0'; bar.append(seg); }
  const key = h('ul', { class: 'seatkey' }, s.list.map(([p, n]) => h('li', {}, h('i', { class: partyClass(p), 'aria-hidden': 'true' }), h('b', { text: String(n) }), ' ' + p)));
  const lines = [h('p', { class: 'dbig' }, h('b', { text: String(s.total) }), ' ' + chamberName + ' seats filled' + (full ? ' (' + full + ' when every seat is filled)' : ''))];
  if (s.shared) lines.push(h('p', { class: 'dsmall', text: s.shared + (s.shared === 1 ? ' seat changed hands' : ' seats changed hands') + ' during this Congress. Our data gives most past members the dates of the whole Congress, not the day they started or left, so each of those seats is counted once.' }));
  if (s.extra.length) lines.push(h('p', { class: 'dsmall', text: 'Plus ' + s.extra.length + ' non-voting ' + (s.extra.length === 1 ? 'member' : 'members') + ' (delegates or resident commissioner).' }));
  return [...lines, bar, key];
}
function houseSize(day) { const y = +day.slice(0, 4); return y >= 1959 && y < 1963 ? 437 : y >= 1913 ? 435 : null; }

function whoSection(base, cong, day) {
  const cards = [];
  const p = base.presidents.find((x) => inOffice(day, x[3], x[4]));
  if (p) cards.push(card('President', h('p', { class: 'dbig' }, p[2] ? h('a', { href: '/government/presidents/' + p[2] + '.html', text: p[1] }) : p[1]),
    h('p', { class: 'dsmall', text: ordinal(p[0]) + ' president, ' + (p[5] || 'no party') + '. In office ' + short(p[3]) + (p[4] && p[4] <= todayIso() ? ' to ' + short(p[4]) : '') + '.' })));
  const vp = base.vps.find((x) => inOffice(day, x[1], x[2]));
  cards.push(card('Vice President', vp ? h('p', { class: 'dbig', text: vp[0] }) : h('p', { text: 'The office was empty that day.' })));
  const fed = base.fed.find((x) => inOffice(day, x[1], x[2]));
  if (day >= '1913-12-23') cards.push(card('Federal Reserve chair', fed ? h('p', { class: 'dbig', text: fed[0] }) : h('p', { text: 'No chair listed for that day.' }),
    fed && fed[3] ? h('p', { class: 'dsmall', text: 'Until 1936 the Secretary of the Treasury chaired the Federal Reserve Board.' }) : null, src(base, 'fed')));
  if (cong) {
    const n = congressOf(day);
    const house = seatsOn(cong.members, day, 'h'), senate = seatsOn(cong.members, day, 's');
    const congCard = card('Congress', h('p', { class: 'dsmall', text: 'The ' + ordinal(n) + ' Congress, ' + short(cong.start) + ' to ' + short(cong.end) + '. Members serve from the start of a Congress to its end unless they leave early.' }),
      h('h5', { text: 'House' }), ...seatBar('House', house, houseSize(day)),
      h('h5', { text: 'Senate' }), ...seatBar('Senate', senate, null));
    cards.push(congCard);
    cards.push(stateCard(cong, day));
  }
  const sc = base.justices.filter((j) => inOffice(day, j[2], j[3]));
  if (sc.length) {
    const chief = sc.filter((j) => /Chief/.test(j[1]));
    cards.push(card('Supreme Court', h('p', { class: 'dbig' }, h('b', { text: String(sc.length) }), ' justices'),
      h('ul', { class: 'dlist' }, [...chief, ...sc.filter((j) => !/Chief/.test(j[1]))].map((j) => h('li', {}, j[0], h('span', { class: 'dsmall', text: ' · ' + j[1] + ' since ' + j[2].slice(0, 4) })))),
      h('p', { class: 'dsmall' }, 'Start date is the day the commission was signed. ', h('a', { href: '/government/courts/', text: 'Courts on the Government page' })), src(base, 'justices')));
  }
  const cab = base.cabinet.filter((c) => inOffice(day, c[2], c[3]));
  if (cab.length) cards.push(card('Department heads', h('ul', { class: 'dlist' }, cab.map((c) => h('li', {}, h('b', { text: c[0] + ': ' }), c[1]))),
    h('p', { class: 'dsmall', text: 'Only the departments we have dated lists for. Acting heads may be missing.' }), src(base, 'cabinet')));
  return h('section', { class: 'dsec', 'aria-labelledby': 'd-who' }, h('h3', { id: 'd-who', text: 'Who was in office' }), h('div', { class: 'dgrid' }, cards),
    cong ? src(base, 'members') : null);
}
let stateChoice = '';
function stateCard(cong, day) {
  const sel = h('select', { id: 'daystate' }, h('option', { value: '', text: 'Pick a state' }),
    Object.entries({ ...STATES, ...OTHER_PLACES }).filter(([k]) => cong.members.some((r) => r[2] === k)).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => h('option', { value: k, text: v, selected: k === stateChoice })));
  const list = h('div', { class: 'dstate', 'aria-live': 'polite' });
  const draw = () => {
    stateChoice = sel.value;
    if (!sel.value) { list.replaceChildren(); return; }
    const rows = cong.members.filter((r) => r[2] === sel.value && inOffice(day, r[5], r[6]));
    const line = (r) => h('li', {}, r[7] ? h('a', { href: '/government/congress/members/' + r[7] + '.html', text: r[0] }) : r[0],
      h('span', { class: 'dsmall', text: ' · ' + r[4] + (r[1] === 'h' ? (r[3] ? ', district ' + r[3] : ', at-large') : '') }));
    list.replaceChildren(h('h5', { text: 'Senate' }), h('ul', { class: 'dlist' }, rows.filter((r) => r[1] === 's').map(line)),
      h('h5', { text: 'House' }), h('ul', { class: 'dlist' }, rows.filter((r) => r[1] === 'h').map(line)));
  };
  sel.addEventListener('change', draw); draw();
  return card('Your state\'s members that day', h('label', { class: 'sr', for: 'daystate', text: 'State' }), sel, list);
}

function moneySection(base, econ, day) {
  const fy = fyOf(day), tiles = [];
  const debt = base.debt.filter((d) => d[0] <= day).pop();
  if (debt) tiles.push(card('Federal debt', h('p', { class: 'dhero', text: dollars(debt[1]) }),
    h('p', { class: 'dsmall', text: 'Total debt outstanding on ' + short(debt[0]) + ', the last Treasury year-end record on or before this date.' }), src(base, 'debt')));
  const b = base.budget[String(fy)];
  if (b) {
    const g = base.gdpshare[String(fy)];
    tiles.push(card('Federal budget, fiscal year ' + fy,
      h('p', { class: 'dhero', text: (b[2] < 0 ? dollars(-b[2] * 1e6) + ' deficit' : dollars(b[2] * 1e6) + ' surplus') }),
      h('ul', { class: 'dlist' }, h('li', { text: 'Took in: ' + dollars(b[0] * 1e6) + (g ? ' (' + g[0].toFixed(1) + '% of the economy)' : '') }),
        h('li', { text: 'Spent: ' + dollars(b[1] * 1e6) + (g ? ' (' + g[1].toFixed(1) + '% of the economy)' : '') }),
        g ? h('li', { text: 'Debt held by the public: ' + g[3].toFixed(1) + '% of the economy' }) : null),
      h('p', { class: 'dsmall', text: 'Fiscal year ' + fy + ' ran ' + fyWords(fy) + '. Congress writes the budget and the president signs or vetoes it. Dollars are as they were at the time, not adjusted for inflation.' }),
      src(base, 'budget'), g ? src(base, 'gdpshare') : null));
  }
  const ym = day.slice(0, 7);
  const ser = (econ && econ.series) || [];
  for (const s of ser) {
    const at = s.pts.filter((p) => p[0] <= ym).pop();
    if (!at || !s.pts.length || ym < s.pts[0][0]) continue;
    const stale = monthsBetween(at[0], ym);
    const yearAgo = s.pts.filter((p) => p[0] <= shiftMonth(at[0], -12)).pop();
    const kids = [h('p', { class: 'dhero', text: fmt(s.unit, at[1]) }),
      h('p', { class: 'dsmall', text: (s.freq === 'year' ? 'Year ' + at[0].slice(0, 4) : s.freq === 'quarter' ? 'Quarter starting ' + monthWords(at[0]) : monthWords(at[0])) + (stale > (s.freq === 'year' ? 12 : s.freq === 'quarter' ? 3 : 1) ? ' (latest before this date)' : '') +
        (yearAgo && monthsBetween(yearAgo[0], at[0]) <= 15 ? '. A year before: ' + fmt(s.unit, yearAgo[1]) + '.' : '.') })];
    if (s.caveat) kids.push(h('p', { class: 'dwarn', text: 'Read this first: ' + s.about }));
    else kids.push(h('p', { class: 'dsmall', text: s.about }));
    kids.push(spark(s, at[0]));
    kids.push(h('p', { class: 'dsrc' }, 'Source: ', ext(s.src, s.srcname)));
    tiles.push(card(s.label, ...kids));
  }
  if (!ser.length) tiles.push(card('Economy', h('p', { text: 'The economic series are not loaded yet.' })));
  return h('section', { class: 'dsec', 'aria-labelledby': 'd-money' }, h('h3', { id: 'd-money', text: 'Money and the economy' }),
    h('p', { class: 'dsmall', text: 'Numbers are for the month (or the latest quarter or year) that includes ' + short(day) + '. Click a chart to jump to that month.' }),
    h('div', { class: 'dgrid' }, tiles));
}
const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
const shiftMonth = (ym, n) => { const t = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + n; return Math.floor(t / 12) + '-' + pad(t % 12 + 1); };

// A small line of the whole series with the picked month marked. Hover shows the month and value; click jumps there.
function spark(s, ym) {
  const W = 300, H = 64, P = 4, pts = s.pts;
  const t0 = +pts[0][0].slice(0, 4) * 12 + +pts[0][0].slice(5, 7), t1 = +pts[pts.length - 1][0].slice(0, 4) * 12 + +pts[pts.length - 1][0].slice(5, 7);
  let lo = Infinity, hi = -Infinity; for (const p of pts) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }
  if (lo > 0 && s.unit !== 'pct') lo = 0;
  const x = (ymv) => P + ((+ymv.slice(0, 4) * 12 + +ymv.slice(5, 7)) - t0) / Math.max(1, t1 - t0) * (W - 2 * P);
  const y = (v) => H - P - (v - lo) / Math.max(1e-9, hi - lo) * (H - 2 * P);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'spark'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', s.label + ' from ' + monthWords(pts[0][0]) + ' to ' + monthWords(pts[pts.length - 1][0]) + ', low ' + fmt(s.unit, lo) + ', high ' + fmt(s.unit, hi) + '. The marker is ' + monthWords(ym) + '.');
  const mk = (tag, a) => { const el = document.createElementNS(NS, tag); for (const k in a) el.setAttribute(k, a[k]); svg.append(el); return el; };
  if (lo < 0 && hi > 0) mk('line', { x1: P, x2: W - P, y1: y(0), y2: y(0), class: 'zero' });
  mk('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join(''), class: 'ln' });
  const cur = pts.find((p) => p[0] === ym) || pts.filter((p) => p[0] <= ym).pop();
  mk('line', { x1: x(ym), x2: x(ym), y1: P, y2: H - P, class: 'mark' });
  const hov = mk('g', { class: 'hov', visibility: 'hidden' });
  const hl = document.createElementNS(NS, 'line'); hl.setAttribute('y1', P); hl.setAttribute('y2', H - P); hov.append(hl);
  const wrap = h('div', { class: 'sparkwrap' }, svg);
  if (cur) { const dot = h('span', { class: 'sdot', 'aria-hidden': 'true' }); dot.style.left = (x(cur[0]) / W * 100) + '%'; dot.style.top = (y(cur[1]) / H * 100) + '%'; wrap.append(dot); }
  const tip = h('div', { class: 'tip', hidden: true });
  wrap.append(tip);
  const near = (ev) => {
    const r = svg.getBoundingClientRect(); const fx = (ev.clientX - r.left) / r.width * W;
    let best = pts[0], bd = Infinity; for (const p of pts) { const d = Math.abs(x(p[0]) - fx); if (d < bd) { bd = d; best = p; } }
    return { p: best, px: x(best[0]) / W * r.width };
  };
  svg.addEventListener('pointermove', (ev) => {
    const { p, px } = near(ev); hl.setAttribute('x1', x(p[0])); hl.setAttribute('x2', x(p[0])); hov.setAttribute('visibility', 'visible');
    tip.hidden = false; tip.textContent = monthWords(p[0]) + ': ' + fmt(s.unit, p[1]); tip.style.left = Math.max(0, Math.min(px - 60, svg.clientWidth - 140)) + 'px';
  });
  svg.addEventListener('pointerleave', () => { hov.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  svg.addEventListener('click', (ev) => { const { p } = near(ev); show(p[0] + '-01', true); });
  return wrap;
}

function billLabel(t, n) { const b = BILL_WORDS[t]; return b ? b[0] + ' ' + n : String(t).toUpperCase() + ' ' + n; }
function billUrl(c, t, n) { const b = BILL_WORDS[t]; return b ? 'https://www.congress.gov/bill/' + ordinal(c) + '-congress/' + b[1] + '/' + n : null; }
function lawUrl(law) { const m = /^(\d+)-(\d+)$/.exec(law || ''); return m ? 'https://www.govinfo.gov/app/details/PLAW-' + m[1] + 'publ' + m[2] : null; }
function voteRow(v) {
  // [date, chamber, congress, rollnumber, session, clerk_rollnumber, bill, question, result, yea, nay, desc]
  const ch = v[1] === 'h' ? 'House' : 'Senate';
  const links = [ext('https://voteview.com/rollcall/R' + (v[1] === 'h' ? 'H' : 'S') + String(v[2]).padStart(3, '0') + String(v[3]).padStart(4, '0'), 'Voteview: how each member voted')];
  if (v[1] === 's' && v[2] >= 101 && v[5] && v[4]) links.push(ext('https://www.senate.gov/legislative/LIS/roll_call_votes/vote' + v[2] + v[4] + '/vote_' + v[2] + '_' + v[4] + '_' + String(v[5]).padStart(5, '0') + '.htm', 'senate.gov record'));
  return h('li', { class: 'vote' },
    h('p', {}, h('b', { text: ch + (v[6] ? ' · ' + v[6] : '') }), v[7] ? ' · ' + v[7] : ''),
    v[11] ? h('p', { text: v[11] }) : null,
    h('p', { class: 'dsmall' }, (v[8] ? v[8] + '. ' : '') + 'Yes ' + v[9] + ', No ' + v[10] + '.', ' ', ...links.flatMap((a, i) => [i ? ' · ' : '', a])));
}
function lawRow(l) {
  // [date, congress, type, number, title, sponsor, law, cbo[]]
  const kids = [h('b', { text: 'Public Law ' + l[6] }), ' · ', billUrl(l[1], l[2], l[3]) ? ext(billUrl(l[1], l[2], l[3]), billLabel(l[2], l[3])) : billLabel(l[2], l[3]), h('br'), l[4]];
  const more = [];
  if (l[5]) more.push('Sponsor: ' + l[5] + '.');
  const lu = lawUrl(l[6]);
  const links = [lu ? ext(lu, 'Law text (govinfo)') : null, ...(l[7] || []).map((u, i) => ext(u, (l[7].length > 1 ? 'CBO cost estimate ' + (i + 1) : 'CBO cost estimate')))].filter(Boolean);
  return h('li', {}, h('p', {}, ...kids), h('p', { class: 'dsmall' }, more.join(' '), more.length ? ' ' : '', ...links.flatMap((a, i) => [i ? ' · ' : '', a])));
}
function introRow(b) {
  // [date, congress, type, number, title, sponsor, law]
  const u = billUrl(b[1], b[2], b[3]);
  return h('li', {}, u ? ext(u, billLabel(b[2], b[3])) : billLabel(b[2], b[3]), ' ', b[4], h('span', { class: 'dsmall', text: (b[5] ? ' · ' + b[5] : '') + (b[6] ? ' · became Public Law ' + b[6] : '') }));
}

async function lawsSection(base, day) {
  const year = day.slice(0, 4), yd = await get('y' + year);
  const votes = yd ? yd.votes.filter((v) => v[0] === day) : [];
  const L = base.loaded || {};
  const parts = [h('h3', { id: 'd-laws', text: 'What Congress did' })];
  if (L.votes) {
    if (votes.length) parts.push(h('h4', { text: votes.length + ' roll call ' + (votes.length === 1 ? 'vote' : 'votes') + ' that day' }), h('ol', { class: 'votes' }, votes.map(voteRow)));
    else parts.push(h('p', { text: 'No recorded roll call votes that day. Many bills pass by voice vote, which has no roll call.' }));
    parts.push(await voteJumps(day), src(base, 'votes'));
  } else parts.push(h('p', { class: 'dsmall', text: 'Roll call votes are not loaded yet.' }));
  const bl = L.bills;
  if (bl && day >= bl.from) {
    const laws = yd ? yd.laws : [];
    const today = laws.filter((l) => l[0] === day), week = laws.filter((l) => l[0] > addDays(day, -7) && l[0] < addDays(day, 7) && l[0] !== day);
    parts.push(h('h4', { text: today.length ? today.length + (today.length === 1 ? ' bill became law that day' : ' bills became law that day') : 'No bill became law that day' }));
    if (today.length) parts.push(h('ul', { class: 'dlist laws' }, today.map(lawRow)));
    if (week.length) parts.push(h('details', {}, h('summary', { text: week.length + ' more became law within a week either side' }), h('ul', { class: 'dlist laws' }, week.map(lawRow))));
    const bm = await get('b' + day.slice(0, 7)); const intro = bm ? bm.bills.filter((b) => b[0] === day) : [];
    parts.push(h('h4', { text: intro.length + (intro.length === 1 ? ' bill or joint resolution introduced that day' : ' bills and joint resolutions introduced that day') }));
    if (intro.length) parts.push(h('details', {}, h('summary', { text: 'Show them' }), h('ul', { class: 'dlist' }, intro.map(introRow))));
    parts.push(h('p', { class: 'dsmall', text: 'Bills and laws from ' + short(bl.from) + ' to ' + short(bl.through) + '. A bill becomes law on the day the president signs it, or when Congress overrides a veto, or after ten days without a signature while Congress is in session.' }), src(base, 'bills'));
  } else {
    parts.push(h('p', { class: 'dsmall', text: bl ? 'Bill and law lists start ' + short(bl.from) + '. Earlier years are not loaded yet; the votes above still show what came to a recorded vote.' : 'Bill and law lists are not loaded yet.' }));
  }
  return h('section', { class: 'dsec', 'aria-labelledby': 'd-laws' }, ...parts);
}
async function voteJumps(day) {
  // Nearest days with a roll call, looking back and ahead up to two years.
  let before = null, after = null;
  for (let y = +day.slice(0, 4); y >= +day.slice(0, 4) - 2 && !before; y--) { const d = await get('y' + y); if (d) before = d.votes.map((v) => v[0]).filter((x) => x < day).pop() || null; }
  for (let y = +day.slice(0, 4); y <= +day.slice(0, 4) + 2 && !after; y++) { const d = await get('y' + y); if (d) after = d.votes.map((v) => v[0]).find((x) => x > day) || null; }
  return h('div', { class: 'nav2' },
    h('button', { type: 'button', disabled: !before, onclick: () => show(before, true) }, before ? 'Vote day before: ' + short(before) : 'No earlier vote day found'),
    h('button', { type: 'button', disabled: !after, onclick: () => show(after, true) }, after ? 'Vote day after: ' + short(after) : 'No later vote day found'));
}
function timelineSection(day) {
  const T = window.TL_DATA || {}, idx = T['data/chapters.json'];
  const all = idx ? idx.chapters.flatMap((c) => (T[c.file] ? T[c.file].events : [])) : [];
  const ev = all.filter((e) => { const m = String(e.year).match(/\d{4}/g); if (!m) return false; const a = m[0], b = m[m.length - 1]; return day.slice(0, 4) >= a && day.slice(0, 4) <= b; });
  if (!ev.length) return null;
  return h('section', { class: 'dsec' }, h('h3', { text: 'On this timeline' }),
    h('ul', { class: 'dlist' }, ev.map((e) => h('li', {}, h('a', { href: '#' + e.id, text: e.year + ': ' + e.name })))));
}

// ---------- draw ----------
let showing = null, token = 0;
async function show(day, push) {
  const base = await get('base');
  if (!base) { note.textContent = 'The date data could not load. Reload the page.'; return; }
  const first = base.first, last = todayIso();
  if (day < first) { note.textContent = 'The first Congress met on ' + short(first) + '. Pick that day or later.'; day = first; }
  if (day > last) { note.textContent = 'That date is in the future. Showing today. Upcoming votes are on the Get Involved page.'; day = last; }
  showing = day; const my = ++token;
  pick.value = day; text.value = short(day);
  if (push) { const u = new URL(location.href); u.searchParams.set('date', day); u.hash = ''; history.pushState({ date: day }, '', u); }
  out.setAttribute('aria-busy', 'true');
  const [cong, econ] = await Promise.all([get('c' + String(congressOf(day)).padStart(3, '0')), get('econ')]);
  const laws = await lawsSection(base, day);
  if (my !== token) return;
  out.replaceChildren(
    h('div', { class: 'dhead' }, h('h3', { class: 'dday', text: long(day) }),
      h('div', { class: 'nav2' }, h('button', { type: 'button', onclick: () => show(addDays(day, -1), true) }, '← Day before'),
        h('button', { type: 'button', disabled: day >= last, onclick: () => show(addDays(day, 1), true) }, 'Day after →'))),
    h('nav', { class: 'djump', 'aria-label': 'Sections' }, h('a', { href: '#d-who', text: 'Who was in office' }), h('a', { href: '#d-laws', text: 'What Congress did' }), h('a', { href: '#d-money', text: 'Money and the economy' })),
    ...[whoSection(base, cong, day), laws, moneySection(base, econ, day), timelineSection(day)].filter(Boolean));
  out.removeAttribute('aria-busy');
}
form.addEventListener('submit', (ev) => {
  ev.preventDefault(); note.textContent = '';
  const r = parse(text.value);
  if (!r.day) { note.textContent = 'We could not read that date. Try 1964-07-02, 7/2/1964 or July 2 1964.'; return; }
  if (r.yearOnly) note.textContent = 'You typed a year, so this shows July 1. Pick a day to be exact.';
  if (r.monthOnly) note.textContent = 'You typed a month, so this shows the first day of it.';
  show(r.day, true);
});
pick.addEventListener('change', () => { if (pick.value) { note.textContent = ''; show(pick.value, true); } });
for (const b of document.querySelectorAll('[data-day]')) b.addEventListener('click', () => { note.textContent = ''; show(b.dataset.day === 'today' ? todayIso() : b.dataset.day, true); });
window.addEventListener('popstate', () => { const d = new URL(location.href).searchParams.get('date'); if (d && d !== showing) show(d, false); });
pick.max = todayIso();
const start = new URL(location.href).searchParams.get('date');
const parsed = start ? parse(start).day : null;
show(parsed || todayIso(), false);
})();
