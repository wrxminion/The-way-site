/* The Way UK: map, postcode lookup, voter guide and "who decides what" (/uk/).
   Shapes and postcodes are fixed files. data/members.json holds today's members and is refreshed daily (tools/uk/README.md).
   A postcode is looked up in this page: only its first letter reaches our server, as the name of the file to load. */
'use strict';
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PARTY = {Lab: 'Labour', Con: 'Conservative', LD: 'Liberal Democrat', Ref: 'Reform UK', SNP: 'SNP', SF: 'Sinn Féin', Grn: 'Green', DUP: 'DUP', PC: 'Plaid Cymru', SDLP: 'SDLP', APNI: 'Alliance', UUP: 'Ulster Unionist', TUV: 'TUV', YP: 'Your Party', RB: 'Restore Britain', Ind: 'Independent', Spk: 'Speaker', PO: 'Presiding Officer', PBP: 'People Before Profit', Oth: 'Other party'}; /* colours: .p-Lab and so on in uk.css */
const NAT = {E:'England',S:'Scotland',W:'Wales',N:'Northern Ireland'};
const dot = p => `<i class="p-${p}"></i>`;

/* ---------- pages that need no map data ---------- */
/* scroll to a part of the page, below whatever the site header and its banner keep on screen */
const goTo = el => { el.style.scrollMarginTop = Math.max(60, $('.hb-bar')?.offsetHeight || 0) + 8 + 'px'; el.scrollIntoView(); };
const views = $$('[data-view]').map(v => v.dataset.view);
let shown;
function route(e) {
  const v = location.hash.slice(1).split('/')[0] || 'home'; if (!views.includes(v)) return; /* #money/mp-AFM: the part after the slash belongs to money.js */
  const moved = v !== shown; shown = v;
  $$('[data-view]').forEach(s => s.hidden = s.dataset.view !== v);
  $$('#nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = $(`[data-view=${v}]`).dataset.title + ' | The Way UK';
  if (e && moved) goTo($('#main'));
}
addEventListener('hashchange', route); route();

const now = new Date(), days = Math.round((Date.UTC(2027, 4, 6) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
$$('[data-days]').forEach(e => e.textContent = days);
$$('[data-until]').forEach(e => e.hidden = days < 0);

$('#nations').innerHTML = [['Scotland', 8, '1 MP, 1 constituency MSP and 7 regional MSPs'], ['Wales', 6, '1 MP and 6 Members of the Senedd'], ['Northern Ireland', 5, '1 MP and 5 Assembly members'], ['England', 0, '1 MP. England has no parliament of its own']]
  .map(([n, k, t]) => `<div class="nat"><h3>${n}</h3><b>${k + 1}</b><div class="dots"><i class="m"></i>${'<i></i>'.repeat(k)}<span>${t}</span></div></div>`).join('');

const UKP = [['Immigration'], ['Defence and foreign affairs'], ['The state pension'], ['Broadcasting']];
const WHO = {
  E: ['No separate parliament', 'England', [], [['The NHS'], ['Schools'], ['Police and courts'], ['Income tax'], ['Disability benefits'], ...UKP], 'England has no parliament of its own. Laws on its NHS and schools are made by the UK Parliament.', [['UK Parliament', 'https://www.parliament.uk/']],
    [['Rubbish and recycling'], ['Planning applications'], ['Social care'], ['Education services'], ['Libraries']], 'In some areas a county council and a district council split these jobs.', ['GOV.UK', 'https://www.gov.uk/understand-how-your-council-works']],
  S: ['Scottish Parliament', 'Holyrood', [['The NHS'], ['Schools'], ['Police and courts'], ['Income tax rates and bands', 'On wages and pensions, not savings'], ['Disability benefits']], [['Universal Credit'], ...UKP], '', [['Scottish Parliament', 'https://parliament.scot/about/how-parliament-works/devolved-and-reserved-powers'], ['Institute for Fiscal Studies', 'https://ifs.org.uk/articles/what-devolved-scottish-parliament-and-welsh-senedd']],
    [['Education services'], ['Social care'], ['Local roads'], ['Housing and planning'], ['Rubbish and recycling'], ['Culture and leisure']], '', ['Scottish Government', 'https://www.gov.scot/publications/local-authorities-factsheet/']],
  C: ['Senedd', 'Cardiff Bay', [['The NHS'], ['Schools'], ['Part of income tax', 'Sets the Welsh share of each rate, but not the bands']], [['Police and courts'], ['Disability benefits'], ['Universal Credit'], ...UKP], '', [['Institute for Fiscal Studies', 'https://ifs.org.uk/articles/what-devolved-scottish-parliament-and-welsh-senedd']],
    [['Social care'], ['Housing'], ['Planning'], ['Rubbish and recycling']], '', ['Welsh Government', 'https://www.gov.wales/local-democracy-wales-introduction-local-government-html']],
  N: ['Northern Ireland Assembly', 'Stormont', [['The health service'], ['Schools'], ['Police and courts'], ['Social security'], ['Local government']], [['Income tax'], ['Immigration'], ['Defence and foreign affairs'], ['Broadcasting']], '', [['Northern Ireland Assembly', 'https://www.niassembly.gov.uk/about-the-assembly/what-are-the-powers-of-the-northern-ireland-assembly/']],
    [['Rubbish and recycling'], ['Parks and playgrounds'], ['Local planning'], ['Food safety'], ['Dog control']], 'Councils here do not run schools, libraries, housing or roads.', ['nidirect', 'https://www.nidirect.gov.uk/articles/local-councils']]
};
const EMPTY = 'No member right now';
const li = a => `<ul>${a.map(([t, s]) => `<li>${t}${s ? `<small>${s}</small>` : ''}</li>`).join('')}</ul>`;
function who(n) {
  const [own, , a, b, none, src, local, localNote, localSrc] = WHO[n];
  $('#who').innerHTML = `<div class="own"><h2>${own}</h2>${none ? `<p>${none}</p>` : li(a)}</div><div><h2>UK Parliament</h2>${li(b)}</div><div><h2>Your council</h2>${li(local)}${localNote ? `<p>${localNote}</p>` : ''}</div>`;
  $('#whosrc').innerHTML = 'Sources: ' + [...src, localSrc].map(([t, u]) => `<a href="${u}">${t}</a>`).join(', ') + '. These are the main jobs, not a full list.';
}
const press = (box, b) => $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === b));
$('#pnat').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { press($('#pnat'), b); who(b.dataset.n); } }); who('E');

/* ---------- map ---------- */
let readOn = '', W = [], D = {areas: [], regions: {}, ni: {}}, layer = 'W', shape = 'geo', paint = 'party', only = null, sel = null, vb = null, hitPt = null;
const svg = $('#ukmap'), panel = $('#panel');
const HOME = {W: [-60, -60, 6680, 12340], S: [0, -20, 4760, 7050], C: [1420, 8290, 2180, 2410], N: [-50, 6150, 1880, 1540]};
const FULLHEX = [-60, -60, 8380, 12380];
const hx = c => { const x = (c[0] + 757068) / 126, y = (7971412 - c[1]) / 126, r = 156, h = 135; return `M${x - r} ${y}L${x - r / 2} ${y - h}L${x + r / 2} ${y - h}L${x + r} ${y}L${x + r / 2} ${y + h}L${x - r / 2} ${y + h}z`; };
const hxc = c => [(c[0] + 757068) / 126, (7971412 - c[1]) / 126];
const niMembers = n => D.ni[n] || D.ni[n.replace(' and Mid Down', '')] || [];
const items = () => layer === 'W' ? W.map(w => ({id: w[0], name: w[1], who: w[4], p: w[5], d: shape === 'hex' ? hx(w[7]) : w[9]}))
  : layer === 'N' ? W.filter(w => w[2] === 'N').map(w => ({id: w[0], name: w[1], who: '5 Assembly members', p: null, d: w[9]}))
  : D.areas.filter(a => a[2] === (layer === 'S' ? 'S' : 'W')).map(a => ({id: a[0], name: a[1], who: layer === 'S' ? a[4][0]?.[0] || EMPTY : '6 Members of the Senedd', p: layer === 'S' ? a[4][0]?.[1] || null : lead(a[4]), d: a[5]}));
const lead = m => { const c = tally(m); return c[0] && (!c[1] || c[0][1] > c[1][1]) ? c[0][0] : null; };
const tally = m => Object.entries(m.filter(x => x[1]).reduce((o, [, p]) => (o[p] = (o[p] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);

function setBox(b) { vb = b; svg.setAttribute('viewBox', b.map(n => Math.round(n * 10) / 10).join(' ')); }
function homeBox() { return [...(layer === 'W' && shape === 'hex' ? FULLHEX : HOME[layer])]; }
function draw(keep) {
  const its = items(); svg.classList.toggle('plain', paint === 'plain');
  const back = layer === 'W' ? '' : `<path class="back" d="${W.filter(w => w[2] !== {S: 'S', C: 'W', N: 'N'}[layer]).map(w => w[9]).join('')}"/>`;
  svg.innerHTML = back + its.map(i => `<path data-id="${i.id}" d="${i.d}"${paint === 'party' && (i.p || layer !== 'N') ? ` class="p-${i.p || 'none'}"` : ''}/>`).join('');
  if (!keep) setBox(homeBox());
  svg._i = Object.fromEntries(its.map(i => [i.id, i]));
  legend(its); mark();
  $('#shape').hidden = layer !== 'W'; $('#paint').hidden = layer === 'N'; $('#jump').hidden = !(layer === 'W' && shape === 'geo');
  $('#mapnote').textContent = {
    W: `MPs as of ${readOn}. In Equal seats view every seat is the same size, so crowded cities are as easy to see as the Highlands.`,
    S: 'Constituency MSPs shown. Each area also has 7 regional MSPs. Members as of ' + readOn + '.',
    C: 'Each Welsh area elects 6 members together. By party shows the party with the most of those 6. Grey means a tie.',
    N: 'These are the lines for the 6 May 2027 Assembly election. Today\'s members were elected in 2022 on slightly older lines.'}[layer];
}
function legend(its) {
  let c, unit;
  if (layer === 'S') c = tally([...D.areas.filter(a => a[2] === 'S').flatMap(a => a[4]), ...Object.values(D.regions).flat()]);
  else if (layer === 'C') c = tally(D.areas.filter(a => a[2] === 'W').flatMap(a => a[4]));
  else if (layer === 'N') c = tally(Object.values(D.ni).flat());
  else c = tally(W.map(w => [w[4], w[5]]));
  const live = layer === 'W';
  $('#legend').innerHTML = c.map(([p, n]) => `<button data-p="${p}" aria-pressed="${only === p}"${live ? '' : ' disabled'}>${dot(p)}${PARTY[p]} <b>${n}</b></button>`).join('');
}
$('#legend').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; only = only === b.dataset.p ? null : b.dataset.p; $$('#legend button').forEach(x => x.setAttribute('aria-pressed', x.dataset.p === only)); mark(); });
function mark() {
  const id = selId();
  $$('path[data-id]', svg).forEach(p => { const i = svg._i[p.dataset.id]; p.classList.toggle('dim', !!only && layer === 'W' && i.p !== only); p.classList.toggle('sel', i.id === id); });
  const s = $('path.sel', svg); if (s) svg.append(s);
}
const selId = () => !sel ? null : layer === 'W' || layer === 'N' ? sel.w?.[0] : sel.d?.[0];

/* point in shape, used to find the Scottish or Welsh area under a click */
const rings = d => d.split('M').slice(1).map(s => { const [a, b] = s.replace('z', '').split('l'); let [x, y] = a.split(' ').map(Number); const n = b.match(/-?\d+/g).map(Number), r = [[x, y]]; for (let i = 0; i < n.length; i += 2) r.push([x += n[i], y += n[i + 1]]); return r; });
function inside(a, [x, y]) { a._r ||= rings(a[5]); let k = false; for (const r of a._r) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[i], [bx, by] = r[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) k = !k; } return k; }
const devAt = pt => D.areas.find(a => inside(a, pt));

function select(w, d, how) {
  sel = {w, d, how};
  if (layer !== 'W') { const l = {E: 'W', S: 'S', W: 'C', N: 'N'}[w[2]]; if (l !== layer) { layer = 'W'; press($('#layers'), $('[data-l=W]')); draw(); } }
  mark(); show();
}
function zoomTo(id) {
  const p = $(`path[data-id="${id}"]`, svg); if (!p) return;
  const b = p.getBBox(), m = Math.max(b.width, b.height, shape === 'hex' ? 900 : 200) * 2.6;
  const r = svg.clientHeight / svg.clientWidth || 1; setBox([b.x + b.width / 2 - m / 2, b.y + b.height / 2 - m * r / 2, m, m * r]);
}
const mem = m => `<ul class="mem">${[...m].sort((a, b) => a[1].localeCompare(b[1])).map(([n, p]) => `<li>${dot(p)}<span>${esc(n)} <small>${PARTY[p]}</small></span></li>`).join('')}</ul>`;
function show() {
  if (!sel) { panel.innerHTML = '<h2>Pick your area</h2><p>Type a postcode, or click the map. You will see your MP and everyone else you elect.</p><p class="note">Hold Ctrl and scroll to zoom. On a phone, use two fingers.</p>'; return; }
  const {w, d, how} = sel, n = w[2]; let k = 1, more = '';
  if (n === 'S') {
    k = 9;
    more = d ? `<h3>Scottish Parliament: ${esc(d[1])}</h3><p class="facts">Your constituency MSP</p>${mem(d[4])}<p class="facts">Your 7 regional MSPs for ${esc(d[3])}</p>${mem(D.regions[d[3]] || [])}`
      : '<h3>Scottish Parliament</h3><p>You also have 1 constituency MSP and 7 regional MSPs. Holyrood uses different lines, so type your postcode or click your spot on the map to see them.</p>';
  } else if (n === 'W' && d) { k = 7; more = `<h3>Senedd: ${esc(d[1])}</h3><p class="facts">6 members, elected together</p>${mem(d[4])}`; }
  else if (n === 'N') { k = 6; more = `<h3>Northern Ireland Assembly</h3><p class="facts">5 members, elected in 2022. All 90 seats are up on 6 May 2027.</p>${mem(niMembers(w[1]))}`; }
  else if (n === 'E') more = '<h3>No parliament of its own</h3><p>In England your MP votes on the NHS and schools as well as UK-wide laws.</p>';
  panel.innerHTML = `<p class="tot"><b>${k}</b><span>${k === 1 ? 'person speaks' : 'people speak'} for you<br>in ${NAT[n]}, plus your councillors</span></p>
    <h2>${esc(w[1])}</h2>${w[10] ? `<p class="facts" lang="cy">${esc(w[10])}</p>` : ''}${how ? `<p class="facts">${esc(how)}</p>` : ''}
    <p class="mp">${esc(w[4])}</p>${w[5] ? `<p class="chip">${dot(w[5])}${w[5] === 'Spk' ? 'The Speaker' : PARTY[w[5]] + ' MP'}</p>` : '<p class="facts">Voters here will choose a new MP in a by-election.</p>'}
    ${w[6] ? `<p class="facts">${w[6].toLocaleString('en-GB')} voters when the lines were drawn</p>` : ''}${more}
    <p class="acts"><a href="https://members.parliament.uk/FindYourMP">Check with Parliament</a><a href="https://www.writetothem.com/">Write to them</a>${w[5] ? `<a href="#money/mp-${w[0]}">Who funds this MP?</a>` : ''}</p>`;
}
const reveal = () => { if (innerWidth <= 900) requestAnimationFrame(() => goTo(panel)); };
const note = (t, x) => { sel = null; mark(); panel.innerHTML = `<h2>${esc(t)}</h2><p>${x}</p>`; };

/* ---------- search: postcode, place or MP ---------- */
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/ +/g, ' ').trim();
const matches = q => { const n = norm(q); if (n.length < 2) return []; return W.map(w => { const a = norm(w[1]), b = norm(w[4]); return [a.startsWith(n) ? 0 : (' ' + a).includes(' ' + n) ? 1 : (' ' + b).includes(' ' + n) ? 2 : a.includes(n) ? 3 : 9, w]; }).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 7).map(x => x[1]); };
const PC = /^([A-Z]{1,2})(\d[A-Z\d]?) ?(\d)([A-Z]{2})$/, shards = {};
const asPostcode = q => q.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.+)(\d[A-Z]{2})$/, '$1 $2').match(PC);
/* [seat, Scottish or Welsh area, units, council number] for one postcode, or an error */
async function postcode(m) {
  const r = shards[m[1][0]] ||= await fetch(`data/pc/${m[1][0]}.json`).then(r => { if (!r.ok) throw r.status; return r.json(); });
  const hit = (r[`${m[1]}${m[2]} ${m[3]}`] || []).find(x => x[2].match(/../g).includes(m[4]));
  if (!hit) throw 404;
  return hit;
}
const devFor = w => w[2] === 'W' ? devAt(w[8]) : null;
function toUK() { if (layer !== 'W') { layer = 'W'; press($('#layers'), $('[data-l=W]')); draw(); } only = null; }
async function find(q) {
  await ready; hideSug(); if (!q.trim()) return;
  if (location.hash !== '#map') { location.hash = 'map'; await new Promise(r => addEventListener('hashchange', r, {once: true})); }
  toUK(); $$('#legend button').forEach(x => x.setAttribute('aria-pressed', false));
  const m = asPostcode(q), up = m && m[0];
  if (m) {
    if (m[1] === 'BT') { note('Northern Ireland postcode', 'Northern Ireland postcodes need a separate licence, so this lookup does not have them yet. Click your seat on the map, or type its name, such as Belfast East or Foyle.'); setBox([...HOME.N]); return; }
    try {
      const hit = await postcode(m);
      const w = W.find(x => x[0] === hit[0]), d = hit[1] ? D.areas.find(a => a[0] === hit[1] && a[2] === w[2]) : devFor(w);
      select(w, d, 'Found from ' + up); zoomTo(w[0]); reveal();
    } catch (e) { note('We could not find ' + up, 'Check the postcode and try again, or type the name of your town or MP.'); setBox(homeBox()); }
    return;
  }
  const w = matches(q)[0];
  if (w) { select(w, devFor(w)); zoomTo(w[0]); reveal(); }
  else { note('No match for ' + q, 'Try a full postcode, the name of your seat, or the name of your MP.'); }
}
$$('[data-find]').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); const a = $('#sug li[aria-selected=true]'); const i = $('input', f); if (a && f.contains(a)) i.value = a.dataset.n; find(i.value); $('#q-map').value = i.value; i.blur(); }));
$$('[data-try]').forEach(b => b.addEventListener('click', () => { $('#q-map').value = b.dataset.try; find(b.dataset.try); }));
const sug = $('#sug'), qm = $('#q-map');
function hideSug() { sug.hidden = true; sug.innerHTML = ''; qm.setAttribute('aria-expanded', false); }
qm.addEventListener('input', () => { const m = /\d/.test(qm.value) ? [] : matches(qm.value); sug.innerHTML = m.map(w => `<li role="option" data-n="${esc(w[1])}">${esc(w[1])}<small>${esc(w[4])}${w[5] ? ', ' + PARTY[w[5]] : ''}</small></li>`).join(''); sug.hidden = !m.length; qm.setAttribute('aria-expanded', !!m.length); });
qm.addEventListener('keydown', e => { const l = $$('li', sug); if (e.key === 'Escape') return hideSug(); if (!l.length || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); let i = l.findIndex(x => x.ariaSelected === 'true'); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((x, j) => x.setAttribute('aria-selected', j === i)); });
sug.addEventListener('pointerdown', e => { const l = e.target.closest('li'); if (l) { e.preventDefault(); qm.value = l.dataset.n; find(l.dataset.n); } });
qm.addEventListener('blur', () => setTimeout(hideSug, 150));

/* ---------- voter guide for 6 May 2027 ---------- */
const X = 'Put a cross next to your choice. If your ward elects more than one councillor, the ballot paper says how many you can pick.', RANK = 'Number your choices 1, 2, 3 and so on. Stop whenever you like.';
const GUIDE = {
  E: {dates: [['19 April', 'Register to vote, by midnight'], ['20 April', 'Ask for a postal vote, by 5pm'], ['27 April', 'Ask for a proxy vote or a free voter ID certificate, by 5pm'], ['6 May', 'Vote, 7am to 10pm']],
    id: ['Yes', 'Bring photo ID. A <a href="https://www.gov.uk/how-to-vote/photo-id-youll-need">passport, driving licence or older person\'s bus pass</a> works, even if it is out of date.'], age: 18, how: X,
    names: 'Candidates have until 8 April. Councils publish the names the next day.', src: [['West Berkshire Council', 'https://www.westberks.gov.uk/local-elections-2027'], ['Folkestone & Hythe council', 'https://www.folkestone-hythe.gov.uk/elections/timetable2027']]},
  S: {dates: [['19 April', 'Register to vote'], ['20 April', 'Ask for a postal vote, by 5pm'], ['27 April', 'Ask for a proxy vote, by 5pm'], ['6 May', 'Vote, 7am to 10pm']],
    id: ['No', 'You do not need photo ID for council elections in Scotland.'], age: 16, how: RANK, names: 'Candidates have until 2 April, 4pm. Your council publishes the names after that.', src: [['Electoral Management Board for Scotland', 'https://www.emb.scot/downloads/file/1252/directions-to-ros-and-eros-slge2027']]},
  W: {dates: [['19 April', 'Register to vote'], ['20 April', 'Ask for a postal vote, by 5pm'], ['27 April', 'Ask for a proxy vote, by 5pm'], ['6 May', 'Vote, 7am to 10pm']],
    id: ['No', 'You do not need photo ID for council elections in Wales.'], age: 16, how: X, names: 'Candidate details are due on <a href="https://vote.wales/">vote.wales</a> from 10 April.', src: [['Electoral Management Board for Wales', 'https://www.dbcc.gov.wales/electoral-management-board/12-26/local-council-elections-2027-recommendations-and-directions']],
    extra: 'Wales is moving to automatic registration: the <a href="https://www.gov.wales/automatic-voter-registration-be-introduced-across-wales">Welsh Government says</a> councils will add people who can vote and write to tell them. Check that you are on the list.'},
  N: {dates: [['15 April', 'Ask for a postal or proxy vote, by 5pm. Start an online postal form by midnight on 14 April'], ['19 April', 'Register to vote'], ['6 May', 'Vote, 7am to 10pm'], ['7 to 11 May', 'Votes are counted, the Assembly first']], on: 2,
    id: ['Yes', 'Bring photo ID. See <a href="https://www.eoni.org.uk/voting/what-photo-id-do-i-need-to-vote/">what works in Northern Ireland</a>. It can be out of date.'], age: 18, how: RANK + ' You get two papers: white for the Assembly, yellow for the council.',
    names: 'Candidates have until 8 April, 1pm.', src: [['Electoral Office for Northern Ireland', 'https://www.eoni.org.uk/media/11tbbcl4/operational-plan-combined-elections-2027-final.pdf']]}
};
let V = null, C = null, vnat = 'E';
const plain = s => s.replace(/, (City|County) of$/, '');
const yes = (word, text) => `<p class="ans${word === 'No' ? ' no' : ''}"><b>${word}</b><span>${text}</span></p>`;
function councilLine(n) {
  const name = esc(plain(n)), mayor = V.mayors.find(m => m.councils.includes(n)), also = mayor ? ` You also choose the mayor of ${mayor.name}.` : '';
  if (V.whole.includes(n)) return yes('Yes', `Every seat on ${name} council is up.${also}`);
  if (V.part.includes(n)) return yes('Yes', `About a third of the seats on ${name} council are up. Most areas vote, but not always every ward.${also}`);
  if (mayor) return yes('Yes', `You choose the mayor of ${mayor.name}. ${name} council itself does not vote in 2027.`);
  if (V.surrey.includes(n)) return yes('No', `${name} is in Surrey, which elected its two new councils in May 2026.`);
  if (V.london.includes(n)) return yes('No', `${name} is in London. Every London borough voted in May 2026.`);
  return yes('No', `We found no council election in ${name} in May 2027.`);
}
function guide(n, lines, from) {
  const g = GUIDE[n]; vnat = n; press($('#vnat'), $(`[data-n=${n}]`, $('#vnat')));
  const all = {E: yes('215', 'councils in England vote. Type your postcode to see if yours is one of them.'), S: yes('32', 'councils vote: every council in Scotland, all 1,226 seats.'),
    W: yes('22', 'councils vote: every council in Wales, all 1,234 seats.'), N: yes('90', 'Assembly seats and 462 council seats: the whole of Northern Ireland votes, twice.')}[n];
  const none = lines && lines.every(l => l.includes('ans no'));
  $('#vres').innerHTML = `${from ? `<p class="facts">${esc(from)}</p>` : ''}${lines ? lines.join('') : all}` + (none
    ? '<p>A parish council or a by-election could still vote that day. Your council\'s website will say. You can <a href="https://www.gov.uk/register-to-vote">register now</a> to be ready for the next one.</p>'
    : `<ol class="dates">${g.dates.map(([d, t], i) => `<li${i === (g.on ?? 3) ? ' class="on"' : ''}><b>${d}</b><span>${t}</span></li>`).join('')}</ol>
    <p><a class="cta" href="https://www.gov.uk/register-to-vote">Register on GOV.UK</a></p>
    <div class="who"><div><h3>Photo ID</h3><p class="fig">${g.id[0]}</p><p>${g.id[1]}</p></div><div><h3>Voting age</h3><p class="fig">${g.age}</p><p>On the day of the vote.</p></div><div><h3>How to mark the paper</h3><p>${g.how}</p></div></div>
    ${g.extra ? `<p>${g.extra}</p>` : ''}<p>${g.names}</p><p class="note">Dates from ${g.src.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join(' and ')}.</p>`);
}
async function findVote(q) {
  if (!q.trim()) return; await votesReady; await ready;
  const m = asPostcode(q);
  if (m && m[1] === 'BT') return guide('N', null, 'Found from ' + m[0]);
  if (m) {
    try {
      const h = await postcode(m), w = W.find(x => x[0] === h[0]), n = C.names[h[3]];
      return guide(w[2], [w[2] === 'E' ? n ? councilLine(n) : yes('?', 'We could not match this postcode to a council.') : yes('Yes', `Every seat on ${esc(plain(n))} council is up.`)], 'Found from ' + m[0]);
    } catch (e) { $('#vres').innerHTML = `<h3>We could not find ${esc(m[0])}</h3><p>Check the postcode and try again, or type the name of your town or MP.</p>`; return; }
  }
  const w = matches(q)[0];
  if (!w) { $('#vres').innerHTML = `<h3>No match for ${esc(q)}</h3><p>Try a full postcode, the name of your seat, or the name of your MP.</p>`; return; }
  const list = (C.seats[w[0]] || []).map(i => C.names[i]);
  guide(w[2], w[2] === 'N' ? null : list.map(n => w[2] === 'E' ? councilLine(n) : yes('Yes', `Every seat on ${esc(plain(n))} council is up.`)), `${w[1]}${list.length > 1 ? `. This seat covers ${list.length} councils, so type your postcode to see which is yours` : ''}`);
}
$('#vnat').addEventListener('click', e => { const b = e.target.closest('button'); if (b) guide(b.dataset.n); });
$('#vfind').addEventListener('submit', e => { e.preventDefault(); $('#q-vote').blur(); findVote($('#q-vote').value).then(() => { if (innerWidth <= 900) goTo($('#vres')); }); });
guide('E');

/* ---------- pan, zoom, click ---------- */
const toMap = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
function zoom(f, c) { c ||= [vb[0] + vb[2] / 2, vb[1] + vb[3] / 2]; const w = Math.min(14000, Math.max(60, vb[2] * f)), k = w / vb[2]; setBox([c[0] - (c[0] - vb[0]) * k, c[1] - (c[1] - vb[1]) * k, w, vb[3] * k]); }
$('.zoom').addEventListener('click', e => { const z = e.target.closest('button')?.dataset.z; if (z === 'in') zoom(.6); if (z === 'out') zoom(1.6); if (z === 'all') setBox(homeBox()); });
const CITY = [['London', 5030, 10180, 620], ['Birmingham', 4070, 9430, 420], ['Manchester', 3850, 8300, 420], ['Glasgow', 2600, 5640, 380], ['Cardiff', 3170, 10540, 420], ['Belfast', 1460, 6470, 380]];
$('#jump').innerHTML = CITY.map(([n], i) => `<button data-i="${i}">${n}</button>`).join('');
$('#jump').addEventListener('click', e => { const i = e.target.closest('button')?.dataset.i; if (i) { const [, x, y, s] = CITY[i], r = svg.clientHeight / svg.clientWidth; setBox([x - s / 2, y - s * r / 2, s, s * r]); } });
let hintT; svg.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.15 : .87, toMap(e)); } else { $('#hint').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => $('#hint').hidden = true, 1200); } }, {passive: false});
const P = new Map(); let moved = 0, pinch = 0;
svg.addEventListener('pointerdown', e => { P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; });
svg.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, {passive: false});
addEventListener('pointermove', e => {
  const o = P.get(e.pointerId); if (!o) return;
  const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); P.set(e.pointerId, [e.clientX, e.clientY]);
  const k = 1 / svg.getScreenCTM().a;
  if (P.size === 2) { const [a, b] = [...P.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / dist, toMap({clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2})); pinch = dist; setBox([vb[0] - dx * k / 2, vb[1] - dy * k / 2, vb[2], vb[3]]); }
  else if (moved > 5) { svg.classList.add('drag'); setBox([vb[0] - dx * k, vb[1] - (e.pointerType === 'touch' ? 0 : dy * k), vb[2], vb[3]]); $('#tip').hidden = true; }
});
const up = e => { P.delete(e.pointerId); pinch = 0; svg.classList.remove('drag'); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
svg.addEventListener('click', e => {
  if (moved > 5) return; const t = e.target.closest('path[data-id]'); if (!t) return; const id = t.dataset.id, pt = toMap(e);
  if (layer === 'W') { const w = W.find(x => x[0] === id); select(w, w[2] === 'E' || w[2] === 'N' ? null : shape === 'geo' ? devAt(pt) || devFor(w) : devFor(w)); }
  else if (layer === 'N') select(W.find(x => x[0] === id), null);
  else { const d = D.areas.find(a => a[0] === id && a[2] === (layer === 'S' ? 'S' : 'W')); const near = W.filter(w => w[2] === d[2]).find(w => inside(w._g ||= [0, 0, 0, 0, 0, w[9]], pt)) || W.find(w => w[2] === d[2]); select(near, d); }
});
svg.addEventListener('pointermove', e => {
  const tip = $('#tip'), t = e.target.closest('path[data-id]'); if (!t || e.pointerType === 'touch' || P.size) { tip.hidden = true; return; }
  const i = svg._i[t.dataset.id], b = svg.getBoundingClientRect(); tip.innerHTML = `<b>${esc(i.name)}</b>${esc(i.who)}${i.p && layer !== 'C' ? ', ' + PARTY[i.p] : ''}`; tip.hidden = false;
  tip.style.left = Math.min(e.clientX - b.left + 14, b.width - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.min(e.clientY - b.top + 14, b.height - tip.offsetHeight - 8) + 'px';
});
svg.addEventListener('pointerleave', () => $('#tip').hidden = true);
$('#layers').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press($('#layers'), b); layer = b.dataset.l; only = null; if (layer !== 'W') shape = 'geo', press($('#shape'), $('[data-s=geo]')); sel = null; draw(); show(); });
$('#shape').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press($('#shape'), b); shape = b.dataset.s; draw(); });
$('#paint').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press($('#paint'), b); paint = b.dataset.p; draw(true); });

panel.innerHTML = '<p>Loading the map.</p>';
const get = u => fetch(u, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(u); return r.json(); });
const ready = Promise.all([get('data/shapes.json'), get('data/members.json')]).then(([s, m]) => {
  readOn = new Date(m.read + 'T12:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  $$('[data-read]').forEach(e => e.textContent = readOn);
  W = s.seats.map(x => [...x.slice(0, 4), ...(m.mps[x[0]] || [EMPTY, null]), ...x.slice(4, 9)]);
  D = {areas: s.areas.map(x => [...x.slice(0, 4), m.areas[x[0]] || [], x[4], x[5]]), regions: m.regions, ni: m.assembly};
  $('#heroSvg').innerHTML = W.map(x => `<path d="${x[9]}"/>`).join('');
  draw(); const eg = W.find(x => x[1] === 'Cardiff East'); select(eg, devFor(eg), 'Shown as an example');
});
const votesReady = Promise.all([get('data/votes-2027.json'), get('data/councils.json')]).then(([v, c]) => { V = v; C = c; });
votesReady.catch(() => { $('#vres').innerHTML = '<h3>The council list did not load</h3><p>Check your connection and reload the page.</p>'; });
window.UK = {$, $$, esc, dot, PARTY, EMPTY, press, goTo, get, ready, norm, matches, asPostcode, postcode, seats: () => W}; /* used by money.js */
ready.catch(() => { panel.innerHTML = '<h2>The map did not load</h2><p>Check your connection and reload the page.</p>'; });
}
