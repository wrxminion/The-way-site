/* The Way UK: who funds each party and MP (/uk/#money). Needs uk.js.
   data/money-parties.json: Electoral Commission. data/money-mps.json: Parliament's register. Both are made by tools/uk/refresh_money.py.
   The address says what is open: #money/party-labour, #money/mp-AFM, #money/donor-unite-the-union. */
'use strict';
{
const {$, $$, esc, dot, PARTY, press, goTo, get, ready, norm, matches, asPostcode, postcode, seats} = window.UK;
const KIND = {I: 'Person', C: 'Company', U: 'Trade union', A: 'Unincorporated association', L: 'Partnership', T: 'Trust', F: 'Friendly society', R: 'Political party', P: 'Public funds', O: 'Other', '': 'Organisation'};
const KINDS = {I: 'People', C: 'Companies', U: 'Trade unions', A: 'Unincorporated associations', L: 'Partnerships', T: 'Trusts', F: 'Friendly societies', R: 'Other parties', O: 'Other', '': 'Other'};
const CAT = {2: 'Donations and support', 3: 'Gifts and hospitality from the UK', 5: 'Gifts from outside the UK', 4: 'Trips abroad paid by others'};
const full = n => '£' + Math.round(n).toLocaleString('en-GB');
const brief = n => n >= 999500 ? '£' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'm' : n >= 10000 ? '£' + Math.round(n / 1000) + 'k' : full(n);
const day = d => d ? new Date(d + 'T12:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}) : '';
const count = (n, one, many = one + 's') => n.toLocaleString('en-GB') + ' ' + (n === 1 ? one : many);
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const slug = k => k.replace(/ /g, '-'), caps = s => s.replace(/(^| )[a-z]/g, c => c.toUpperCase());

let P = null, M = null, per = 0, started = null, all = false;
const parties = new Map(), donors = new Map(), mps = new Map();
/* donors: key -> {name, kind, also: [other spellings], to: [{party, v: [per period], last}], mps: [{mp, items}]}. Every spelling leads to the same donor. */
const donor = ([k, name, kind, also = []]) => { let d = donors.get(slug(k)); if (!d) { d = {id: slug(k), name, kind, also, to: [], mps: []}; [k, ...also].forEach(x => donors.set(slug(x), d)); } if (!d.kind) d.kind = kind; return d; };
const everyDonor = () => [...new Set(donors.values())];

function load() {
  return started ||= Promise.all([get('data/money-parties.json'), get('data/money-mps.json'), ready]).then(([p, m]) => {
    P = p; M = m;
    p.parties.forEach(x => parties.set(x.id, {...x, from: []}));
    const list = [...parties.values()], who = p.donors.map(donor);
    p.gifts.forEach(([d, r, n, last, ...v]) => { const g = {donor: who[d], party: list[r], v, last}; who[d].to.push(g); list[r].from.push(g); });
    const by = m.donors.map(donor);
    seats().forEach(w => {
      const x = m.mps[w[0]]; if (!w[5]) return;
      /* an entry belongs to the person, not the seat: after a by-election the old MP's entries are not shown */
      const items = x && x.name === w[4] ? x.items.map(([cat, d, v, date, reg, flags, text, where, id]) => ({cat, donor: by[d], v, date, reg, flags, text, where, id})) : [];
      const mp = {id: w[0], name: w[4], seat: w[1], p: w[5], items}; mps.set(w[0], mp);
      items.forEach(i => { let t = i.donor.mps.find(y => y.mp === mp); if (!t) i.donor.mps.push(t = {mp, items: []}); t.items.push(i); });
    });
    page(); show();
  }).catch(e => { console.error(e); $('#mbars').innerHTML = '<p>The donations did not load. Check your connection and reload the page.</p>'; });
}

/* bar widths: the site's security policy blocks style attributes, so they are set here */
const size = box => $$('[data-w]', $(box)).forEach(e => e.style.setProperty('--w', e.dataset.w + '%'));

/* ---------- the page around the trail ---------- */
function page() {
  const q = P.periods[0];
  $('#mtop').innerHTML = `<b>${brief(sum(P.parties, x => x.v[0][0]))}</b> given to parties, ${esc(q.name)}`;
  $('#mper').innerHTML = P.periods.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === per}">${esc(x.short)}</button>`).join('');
  $('[data-mthrough]').textContent = `, gifts accepted up to ${day(P.through)}`; $('[data-mregister]').textContent = `, published ${day(M.register)}`;
  bars();
  const top = [...mps.values()].map(m => [m, support(m)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  $('#mpnote').textContent = `Donations and support in the register published ${day(M.register)}, which lists what MPs registered in about the last 12 months. Ranked by size only.`;
  $('#mprank').innerHTML = top.map(([m, v]) => `<li><a href="#money/mp-${m.id}">${esc(m.name)}</a> <b>${full(v)}</b><small>${dot(m.p)}${PARTY[m.p]}, ${esc(m.seat)}</small></li>`).join('');
  const giver = everyDonor().map(d => [d, sum(d.mps, t => sum(t.items, i => i.cat === 2 ? i.v : 0)), d.mps.filter(t => t.items.some(i => i.cat === 2)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  $('#mdrank').innerHTML = giver.map(([d, v, n]) => `<li><a href="#money/donor-${d.id}">${esc(d.name)}</a> <b>${full(v)}</b><small>${KIND[d.kind]}, to ${count(n, 'MP')}</small></li>`).join('');
}
const support = m => sum(m.items, i => i.cat === 2 ? i.v : 0);
function bars() {
  const list = [...parties.values()].filter(p => p.v[per][0] > 0).sort((a, b) => b.v[per][0] - a.v[per][0]), max = list[0].v[per][0], few = list.slice(0, 10), rest = list.slice(10);
  $('#mbars').innerHTML = few.map(p => `<a href="#money/party-${p.id}"><span>${dot(p.c)}${esc(p.name)}</span><b>${brief(p.v[per][0])}</b><i class="p-${p.c}" data-w="${(p.v[per][0] / max * 100).toFixed(2)}"></i></a>`).join('')
    + (rest.length ? `<p>${count(rest.length, 'smaller party', 'smaller parties')}: ${brief(sum(rest, p => p.v[per][0]))} together. Search for one below.</p>` : '');
  size('#mbars');
  const pub = sum(P.parties, p => p.v[per][1]);
  $('#mbarnote').textContent = `${P.periods[per].name}. Ranked by size only. Public funds are left out: parties also got ${brief(pub)} of those in the same period.`;
}
$('#mper').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; per = +b.dataset.i; press($('#mper'), b); bars(); show(); });

/* ---------- one name at a time ---------- */
const focus = () => { const [, t, id] = location.hash.match(/^#money\/(party|mp|donor)-(.+)$/) || []; return t && {t, x: {party: parties, mp: mps, donor: donors}[t].get(decodeURIComponent(id))}; };
function show() {
  if (!P) return;
  let f = focus();
  const missing = f && !f.x; if (!f || missing) f = {t: 'party', x: [...parties.values()].sort((a, b) => b.v[per][0] - a.v[per][0])[0]};
  if (missing) $('#mmsg').textContent = 'We have no money records under that name. The party with the largest total is shown.';
  ({party: showParty, mp: showMp, donor: showDonor})[f.t](f.x);
  size('#mpanel');
}
const row = (href, name, v, max, small, p) => `<li><a href="#money/${href}">${p ? dot(p) : ''}${esc(name)}</a> <b>${full(v)}</b><i data-w="${Math.max(.5, v / max * 100).toFixed(1)}"${p ? ` class="p-${p}"` : ''}></i><small>${small}</small></li>`;

function showParty(p) {
  const [gifts, pub, n, kinds] = p.v[per], from = p.from.filter(g => g.v[per] > 0).sort((a, b) => b.v[per] - a.v[per]), shown = all ? from : from.slice(0, 15), max = from[0]?.v[per] || 1;
  const mix = Object.entries(Object.entries(kinds || {}).reduce((o, [k, v]) => (o[KINDS[k]] = (o[KINDS[k]] || 0) + v, o), {})).sort((a, b) => b[1] - a[1]);
  $('#mpanel').innerHTML = `<h3 class="who2">${dot(p.c)}${esc(p.full)}</h3><p class="sumup"><b>${brief(gifts)}</b><span>in ${count(n, 'donation')}<br>${esc(P.periods[per].name)}</span></p>
    ${mix.length ? `<p class="facts">${mix.map(([k, v]) => `${k} ${brief(v)}`).join(', ')}.</p>` : ''}${pub ? `<p class="facts">Public funds, not counted above: ${full(pub)}.</p>` : ''}
    ${from.length ? `<h4>Donors, biggest first</h4><ol class="rows">${shown.map(g => row('donor-' + g.donor.id, g.donor.name, g.v[per], max, KIND[g.donor.kind] + also(g.donor, p))).join('')}</ol>` : '<p>No donations reported in this period.</p>'}
    ${per === 3 && all ? `<p class="facts">Donors who gave less than ${full(P.small)} in all, and nothing since the 2024 election, are counted but not listed.</p>` : ''}
    ${from.length > shown.length ? `<button type="button" class="more" data-more>Show all ${count(from.length, 'donor')}</button>` : ''}`;
  web({name: p.name, c: p.c, sub: brief(gifts)}, from.map(g => ({href: 'donor-' + g.donor.id, name: g.donor.name, v: g.v[per], dots: g.donor.to.filter(t => t.party !== p && t.v[per]).map(t => t.party.c)})), 'donors');
}
const also = (d, p) => { const o = d.to.filter(t => t.party !== p && t.v[per]).length, m = d.mps.length; return (o ? `, also to ${count(o, 'other party', 'other parties')}` : '') + (m ? `, also to ${count(m, 'MP')}` : ''); };

function entry(i, who) {
  const when = i.date ? day(i.date) : i.reg ? 'Registered ' + day(i.reg) : 'Date not given';
  const tags = [i.flags.includes('L') && 'given to a local party or through the central party', i.flags.includes('K') && 'in kind, not cash', i.flags.includes('S') && 'shared with other people'].filter(Boolean).join(', ');
  return `<li>${who} <b>${full(i.v)}</b><small>${esc([when, i.where, tags].filter(Boolean).join(', '))}.${i.text ? ' ' + esc(i.text) : ''} <a href="https://interests-api.parliament.uk/api/v1/Interests/${i.id}">Official entry ${i.id}</a></small></li>`;
}
function showMp(m) {
  const by = new Map(); m.items.forEach(i => by.set(i.donor, (by.get(i.donor) || 0) + i.v));
  const from = [...by].sort((a, b) => b[1] - a[1]);
  $('#mpanel').innerHTML = `<h3 class="who2">${dot(m.p)}${esc(m.name)}</h3><p class="facts">${PARTY[m.p]}, ${esc(m.seat)}. Registered in about the last 12 months, as published ${day(M.register)}.</p>
    <p class="sumup"><b>${brief(support(m))}</b><span>in donations<br>and support</span></p>
    ${m.items.length ? [2, 3, 5, 4].map(c => { const l = m.items.filter(i => i.cat === c); return l.length ? `<h4>${CAT[c]}: ${full(sum(l, i => i.v))}</h4><ol class="rows plain">${l.map(i => entry(i, `<a href="#money/donor-${i.donor.id}">${esc(i.donor.name)}</a>`)).join('')}</ol>` : ''; }).join('')
      : '<p>This MP has no donations, gifts or trips in the current register.</p>'}
    <p class="acts"><a href="#map">Back to the map</a></p>`;
  web({name: m.name, c: m.p, sub: m.seat}, from.map(([d, v]) => ({href: 'donor-' + d.id, name: d.name, v, dots: d.to.map(t => t.party.c)})), 'donors');
}
function showDonor(d) {
  const to = d.to.filter(t => t.v[per] > 0).sort((a, b) => b.v[per] - a.v[per]), older = d.to.length && !to.length, max = to[0]?.v[per] || 1;
  const got = d.mps.map(t => ({...t, v: sum(t.items, i => i.v)})).sort((a, b) => b.v - a.v);
  $('#mpanel').innerHTML = `<h3 class="who2">${esc(d.name)}</h3><p class="facts">${KIND[d.kind]}${d.also.length ? `. Also filed as ${esc(d.also.map(caps).join(', '))}` : ''}</p>
    ${to.length ? `<p class="sumup"><b>${brief(sum(to, t => t.v[per]))}</b><span>to parties<br>${esc(P.periods[per].name)}</span></p><ol class="rows">${to.map(t => row('party-' + t.party.id, t.party.name, t.v[per], max, `Last gift accepted ${day(t.last)}`, t.party.c)).join('')}</ol>` : ''}
    ${older ? `<p>No gifts to parties in this period. Pick a longer one above.</p>` : ''}
    ${got.length ? `<h4>Reported by ${count(got.length, 'MP')}, about the last 12 months: ${full(sum(got, t => t.v))}</h4><ol class="rows plain">${got.flatMap(t => t.items.map(i => entry(i, `<a href="#money/mp-${t.mp.id}">${dot(t.mp.p)}${esc(t.mp.name)}</a>`))).join('')}</ol>` : ''}
    ${d.to.length ? `<p class="facts">To see each filing, search this name in the <a href="https://search.electoralcommission.org.uk/">Electoral Commission's register</a>.</p>` : ''}`;
  web({name: d.name, c: '', sub: KIND[d.kind]}, [...to.map(t => ({href: 'party-' + t.party.id, name: t.party.name, v: t.v[per], c: t.party.c})), ...got.map(t => ({href: 'mp-' + t.mp.id, name: t.mp.name, v: t.v, c: t.mp.p}))].sort((a, b) => b.v - a.v), 'recipients');
}
$('#mpanel').addEventListener('click', e => { if (e.target.closest('[data-more]')) { all = true; show(); } });

/* ---------- the web: the name in the middle, a line for each donor or recipient, thicker for more money ---------- */
/* shorten a name to about n letters of room; capitals are wider */
const cut = (s, n) => { let room = n; for (let i = 0; i < s.length; i++) if ((room -= /[A-Z]/.test(s[i]) ? 1.3 : 1) < 0) return s.slice(0, i - 1).trimEnd() + '…'; return s; };
let last;
function web(hub, links, what) {
  last = [hub, links, what];
  const slim = $('#mweb').clientWidth < 560, most = slim ? 8 : 14, l = links.slice(0, most), rest = links.length - l.length, max = l[0]?.v || 1;
  const W = slim ? 360 : 760, gap = 62, rows = slim ? l.length : Math.ceil(l.length / 2), top = slim ? 96 : 40, H = Math.max(slim ? 120 : 300, top + rows * gap + (slim ? 0 : 10)), cx = slim ? 38 : W / 2, cy = slim ? 40 : H / 2;
  const at = l.map((x, i) => { if (slim) return [84, top + i * gap + 20, 1]; const right = i % 2, n = right ? Math.floor(l.length / 2) : Math.ceil(l.length / 2); return [right ? W - 232 : 232, H / 2 + (Math.floor(i / 2) - (n - 1) / 2) * gap, right ? 1 : -1]; });
  const wide = v => (1.5 + 20 * Math.sqrt(v / max)).toFixed(1);
  $('#mweb').innerHTML = `<svg viewBox="0 0 ${W} ${H}"${slim ? ' class="slim"' : ''} aria-hidden="true">
    ${l.map((x, i) => { const [a, b] = at[i]; return `<path class="p-${x.c || hub.c || 'none'}" stroke-width="${wide(x.v)}" d="${slim ? `M${cx} ${cy}C${cx} ${b} ${cx} ${b} ${a} ${b}` : `M${cx} ${cy}C${(cx + a) / 2} ${cy} ${(cx + a) / 2} ${b} ${a} ${b}`}"/>`; }).join('')}
    ${l.map((x, i) => { const [a, b, s] = at[i], tx = a + s * 18, end = s < 0 ? ' text-anchor="end"' : ''; return `<a href="#money/${x.href}" tabindex="-1"><rect x="${s < 0 ? 0 : a - 12}" y="${b - 28}" width="${s < 0 ? a + 12 : W - a + 12}" height="56"/><circle class="p-${x.c || 'none'}" cx="${a}" cy="${b}" r="10"/><text x="${tx}" y="${b - 3}"${end}>${esc(cut(x.name, slim ? 30 : 24))}</text><text class="v" x="${tx}" y="${b + 17}"${end}>${full(x.v)}</text>${[...new Set(x.dots || [])].slice(0, 6).map((c, k) => `<circle class="p-${c} sm" cx="${tx + s * (100 + k * 13)}" cy="${b + 12}" r="5"/>`).join('')}</a>`; }).join('')}
    <circle class="hub p-${hub.c || 'none'}" cx="${cx}" cy="${cy}" r="${slim ? 26 : 34}"/>${slim ? `<text class="h" x="76" y="38">${esc(cut(hub.name, 26))}</text><text class="v" x="76" y="58">${esc(cut(hub.sub, 34))}</text>` : `<text class="h" x="${cx}" y="${cy + 60}" text-anchor="middle">${esc(cut(hub.name, 24))}</text><text class="v" x="${cx}" y="${cy + 80}" text-anchor="middle">${esc(cut(hub.sub, 30))}</text>`}</svg>
    <p class="note">${l.length ? `Thicker lines mean more money. ${rest ? `The ${most} largest ${what} are drawn, ${rest.toLocaleString('en-GB')} more are in the list.` : `All ${what} are drawn.`}${l.some(x => x.dots?.length) ? ' Small dots show other parties the same donor gave to.' : ''}` : 'Nothing to draw for this period.'}</p>`;
}
let slimNow; addEventListener('resize', () => { const s = $('#mweb').clientWidth < 560; if (last && s !== slimNow) web(...last); slimNow = s; });

/* ---------- search ---------- */
const qi = $('#q-money'), sug = $('#msug');
function hits(q) {
  const n = norm(q); if (n.length < 2 || !P) return [];
  const rank = s => { const a = norm(s); return a.startsWith(n) ? 0 : (' ' + a).includes(' ' + n) ? 1 : 9; };
  const p = [...parties.values()].map(x => [Math.min(rank(x.name), rank(x.full)), 0, 'party-' + x.id, x.name, 'Party']);
  const m = matches(q).map(w => mps.get(w[0])).filter(Boolean).map(x => [Math.min(rank(x.name), rank(x.seat)), 1, 'mp-' + x.id, x.name, `MP, ${x.seat}`]);
  const given = d => sum(d.to, t => t.v.at(-1)) + sum(d.mps, t => sum(t.items, i => i.v));
  const d = everyDonor().map(x => [Math.min(rank(x.name), ...x.also.map(rank)), 2, 'donor-' + x.id, x.name, 'Donor, ' + KIND[x.kind].toLowerCase(), x]).filter(x => x[0] < 9).map(x => [...x, given(x[5])]).sort((a, b) => a[0] - b[0] || b[6] - a[6]).slice(0, 8);
  return [...p, ...m, ...d].filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8);
}
const hide = () => { sug.hidden = true; sug.innerHTML = ''; qi.setAttribute('aria-expanded', false); };
qi.addEventListener('input', () => { const h = asPostcode(qi.value) ? [] : hits(qi.value); sug.innerHTML = h.map(x => `<li role="option" data-h="${esc(x[2])}">${esc(x[3])}<small>${esc(x[4])}</small></li>`).join(''); sug.hidden = !h.length; qi.setAttribute('aria-expanded', !!h.length); });
qi.addEventListener('keydown', e => { const l = $$('li', sug); if (e.key === 'Escape') return hide(); if (!l.length || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); let i = l.findIndex(x => x.ariaSelected === 'true'); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((x, j) => x.setAttribute('aria-selected', j === i)); });
const open = h => { hide(); qi.blur(); $('#mmsg').textContent = 'Your full postcode never leaves your device.'; if (location.hash === '#money/' + h) goTo($('#trail')); else location.hash = 'money/' + h; };
sug.addEventListener('pointerdown', e => { const li = e.target.closest('li'); if (li) { e.preventDefault(); qi.value = li.firstChild.data; open(li.dataset.h); } });
qi.addEventListener('blur', () => setTimeout(hide, 150));
$('#mfind').addEventListener('submit', async e => {
  e.preventDefault(); const q = qi.value.trim(); if (!q) return; await load();
  const picked = $('li[aria-selected=true]', sug)?.dataset.h, m = asPostcode(q); if (picked) return open(picked);
  if (m) {
    if (m[1] === 'BT') { $('#mmsg').textContent = 'Northern Ireland postcodes need a separate licence. Type the name of your seat, such as Belfast East or Foyle.'; return hide(); }
    try { const hit = await postcode(m); if (mps.has(hit[0])) return open('mp-' + hit[0]); $('#mmsg').textContent = 'That seat has no MP right now.'; }
    catch (x) { $('#mmsg').textContent = `We could not find ${m[0]}. Check it, or type the name of your MP.`; }
    return hide();
  }
  const h = hits(q)[0]; if (h) open(h[2]); else { hide(); $('#mmsg').textContent = `No party, donor or MP here matches "${q}".`; }
});

function route() {
  if (!/^#money(\/|$)/.test(location.hash)) return;
  const sub = location.hash.includes('/'); all = false;
  load().then(() => { show(); if (sub) goTo($('#trail')); });
}
addEventListener('hashchange', route); route();
}
