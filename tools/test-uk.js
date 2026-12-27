// Browser test for the UK pages (site/uk/). Serves site/ with the live security policy and runs headless Chromium.
// Usage: node tools/test-uk.js [screenshot-dir]    (needs the `playwright` package and a Chromium; CHROME=/path to choose one)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', 'site');
const SHOTS = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const CSP = "default-src 'none'; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': CSP });
  fs.createReadStream(f).pipe(res);
});
let fails = 0;
const ok = (c, m) => { console.log((c ? 'pass: ' : 'FAIL: ') + m); if (!c) fails++; };

(async () => {
  const members = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/members.json')));
  const shapes = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/shapes.json')));
  ok(shapes.seats.length === 650 && new Set(shapes.seats.map((s) => s[0])).size === 650, '650 seats, each with its own code');
  ok(shapes.areas.every((a) => (members.areas[a[0]] || []).length) && Object.keys(members.regions).length === 8 && Object.keys(members.assembly).length === 18, 'every Scottish, Welsh and Northern Ireland area has members');
  const votes = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/votes-2027.json'))), councils = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/councils.json')));
  const listed = [...votes.whole, ...votes.part, ...votes.london, ...votes.surrey, ...votes.mayors.flatMap((m) => m.councils)];
  ok(listed.every((n) => councils.names.includes(n)) && votes.whole.length === 135 && votes.part.length === 80 && !votes.whole.some((n) => votes.part.includes(n)), '215 English councils vote, each a real council, none listed twice');
  ok(Object.keys(members.mps).every((c) => shapes.seats.some((s) => s[0] === c)), 'every MP belongs to a seat on the map');

  const funds = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/money-parties.json'))), register = JSON.parse(fs.readFileSync(path.join(ROOT, 'uk/data/money-mps.json')));
  ok(funds.gifts.every((g) => funds.donors[g[0]] && funds.parties[g[1]] && g.length === 8) && funds.periods.length === 4, 'every party gift has a donor, a party and four periods');
  ok(funds.parties.every((p, i) => p.v.every((v, k) => k === 3 || Math.abs(v[0] - funds.gifts.filter((g) => g[1] === i).reduce((t, g) => t + g[4 + k], 0)) < 400)), 'donor amounts add up to each party total');
  ok(Object.keys(register.mps).every((c) => shapes.seats.some((s) => s[0] === c)) && Object.values(register.mps).every((m) => m.items.every((i) => register.donors[i[1]])), 'every MP with money has a seat and every entry has a donor');
  ok(!/[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/.test(JSON.stringify([funds, register.donors])), 'no postcode is in the donor lists');

  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  await Promise.all([1440, 390].map(async (width) => {
    const page = await (await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, hasTouch: width < 600, reducedMotion: 'reduce' })).newPage();
    page.setDefaultTimeout(8000);
    const problems = [], asked = [];
    page.on('console', (m) => { if (/Content Security Policy|Refused|violat/i.test(m.text()) && !/cloudflareinsights/.test(m.text())) problems.push(m.text()); });
    page.on('pageerror', (e) => { console.log('  page error:', e.message); problems.push(e.message); });
    page.on('request', (r) => asked.push(r.url()));
    const at = (n) => width + ': ' + n;
    const shot = async (n, full) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, n + '-' + width + '.png'), fullPage: !!full }); };
    const find = async (q) => { await page.fill('#q-map', q); await page.press('#q-map', 'Enter'); await page.waitForTimeout(300); return page.locator('#panel').innerText(); };

    await page.goto(base + '/uk/');
    await page.locator('#heroSvg path').last().waitFor({ state: 'attached', timeout: 8000 }).catch(() => problems.push('the map did not draw'));
    await page.waitForTimeout(900);
    await shot('home', true);
    for (const v of ['home', 'map', 'vote', 'powers', 'money']) {
      await page.goto(base + '/uk/#' + v); await page.waitForTimeout(250);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at(v + ' has no sideways scroll'));
    }
    await shot('powers', true);
    const vote = async (q) => { await page.fill('#q-vote', q); await page.press('#q-vote', 'Enter'); await page.waitForTimeout(350); return (await page.locator('#vres').innerText()).replace(/\s+/g, ' '); };
    await page.goto(base + '/uk/#vote'); await page.waitForTimeout(300);
    for (const [q, want, what] of [['FY8 1LW', /Yes Every seat on Fylde council/, 'whole council'], ['OL16 1AE', /Yes About a third of the seats on Rochdale/, 'part of a council'],
      ['WA1 1UH', /Yes You choose the mayor of Cheshire and Warrington/, 'mayor only'], ['SW1A 1AA', /No Westminster is in London/, 'London'], ['GU1 3EL', /No Guildford is in Surrey/, 'Surrey'], ['SN1 2JH', /No We found no council election in Swindon/, 'no vote'],
      ['G1 1AB', /Glasgow City council is up.*19 April.*27 April.*Photo ID No .*age 16/i, 'Scotland'], ['CF10 1EP', /Cardiff council is up.*Photo ID No .*age 16/i, 'Wales'], ['BT1 5GS', /90 Assembly seats.*15 April.*Photo ID Yes .*age 18/i, 'Northern Ireland'],
      ['HU1 2AA', /Kingston upon Hull council/, 'a council whose list name ends in "City of"'], ['ZZ9 9ZZ', /could not find/, 'unknown postcode'], ['Barrow', /Westmorland and Furness.*mayor of Cumbria/, 'a place name']]) {
      const got = await vote(q); ok(want.test(got), at('voter guide, ' + what) + (want.test(got) ? '' : ': ' + got.slice(0, 160)));
      if (q === 'FY8 1LW') await shot('vote', true);
    }
    await page.goto(base + '/uk/#powers'); await page.waitForTimeout(250);
    for (const [n, own] of [['S', 'Scottish Parliament'], ['C', 'Senedd'], ['N', 'Northern Ireland Assembly'], ['E', 'No separate parliament']]) {
      await page.click('#pnat [data-n=' + n + ']');
      ok((await page.locator('#who').innerText()).includes(own), at('who decides: ' + own));
    }
    await page.goto(base + '/uk/#home'); await page.waitForTimeout(200);
    await page.click('[data-try="CF10 1EP"]'); await page.waitForTimeout(500);
    let t = await page.locator('#panel').innerText();
    ok(/^7\b/.test(t) && t.includes('Cardiff South and Penarth') && t.includes('Senedd: Caerdydd Penarth'), at('CF10 1EP shows its MP and Senedd area'));
    ok(await page.locator('#panel .mem li').count() === 6, at('six Senedd members are named'));
    const box = await page.evaluate((w) => { const r = document.querySelector(w > 900 ? '.maptop' : '#panel').getBoundingClientRect(), b = document.querySelector('.hb-bar'); return [Math.round(r.top), b ? Math.round(b.getBoundingClientRect().bottom) : 0, innerHeight]; }, width);
    ok(box[0] >= box[1] - 1 && box[0] < box[2] / 2, at('the answer is on screen, not under the banner') + ' ' + box);
    await shot('map');
    t = await find('G1 1AB'); ok(/^9\b/.test(t) && t.includes('Glasgow East') && t.includes('Glasgow Central'), at('G1 1AB shows its MP and Scottish Parliament area'));
    ok(await page.locator('#panel .mem li').count() === 8, at('eight Scottish Parliament members are named'));
    t = await find('sw1a1aa'); ok(t.includes('Cities of London and Westminster'), at('a postcode with no space works'));
    t = await find('BT1 5GS'); ok(/separate licence/.test(t), at('Northern Ireland postcodes say why they are missing'));
    t = await find('ZZ9 9ZZ'); ok(/could not find/.test(t), at('an unknown postcode says so'));
    t = await find('foyle'); ok(/^6\b/.test(t) && t.includes('Foyle') && await page.locator('#panel .mem li').count() === 5, at('a seat name works, with five Assembly members'));
    t = await find('Orkney'); ok(t.includes('Orkney and Shetland'), at('part of a seat name works'));
    ok(!asked.some((u) => /CF10|1EP|G1%20|SW1A|FY8|OL16|foyle|barrow/i.test(u)), at('no request carries what was typed'));
    ok(asked.filter((u) => !u.startsWith(base)).every((u) => /cloudflareinsights/.test(u)), at('no outside requests'));
    for (const l of ['S', 'C', 'N', 'W']) {
      await page.click('[data-l=' + l + ']');
      ok(await page.locator('#ukmap path[data-id]').count() === { S: 73, C: 16, N: 18, W: 650 }[l], at('layer ' + l + ' draws every area'));
    }
    const fill = await page.evaluate(() => { const p = document.querySelector('#ukmap path.p-Lab'); return p && getComputedStyle(p).fill; });
    ok(fill === 'rgb(232, 53, 79)', at('party colour reaches the map'));
    await page.click('[data-s=hex]'); await page.waitForTimeout(150); await shot('equal-seats');
    ok(!problems.length, at('no script errors or blocked content') + (problems.length ? ' ' + problems.slice(0, 4).join(' | ') : ''));

    // Money: parties, donors and MPs, both ways.
    await page.goto(base + '/uk/#money'); await page.locator('#mbars a').first().waitFor();
    const panel = async () => (await page.locator('#mpanel').innerText()).replace(/\s+/g, ' ');
    const money = async (q) => { await page.fill('#q-money', q); await page.press('#q-money', 'Enter'); await page.waitForTimeout(400); return panel(); };
    const sizes = () => page.locator('#mbars a i').evaluateAll((l) => l.map((e) => parseFloat(e.style.getPropertyValue('--w'))).filter((n) => !isNaN(n)));
    for (const i of [0, 1, 2, 3]) { await page.click('#mper [data-i="' + i + '"]'); const w = await sizes(); ok(w.length > 5 && w[0] === 100 && w.every((n, k) => !k || n <= w[k - 1]), at('money, period ' + i + ' ranks parties by size')); }
    await page.click('#mper [data-i="0"]'); await shot('money', true);
    t = await money('Labour Party'); ok(/^Labour Party £[\d.]+m in \d+ donations/.test(t) && /Unite the Union/.test(t), at('money, a party lists its donors'));
    await shot('money-party');
    t = await money('unite the union'); ok(/^Unite the Union Trade union/.test(t) && /Labour £/.test(t) && /Reported by \d+ MPs/.test(t), at('money, a donor lists parties and MPs'));
    await shot('money-donor');
    t = await money('CF10 1EP'); ok(t.includes(members.mps[shapes.seats.find((s) => s[1] === 'Cardiff South and Penarth')[0]][0]), at('money, a postcode opens its MP'));
    await page.goto(base + '/uk/#money/mp-MKF'); await page.waitForTimeout(400); t = await panel();
    ok(t.includes(members.mps.MKF[0]) && /Official entry \d+/.test(t), at('money, a link opens an MP with official entries')); await shot('money-mp');
    ok(/matches "zzqq"/.test((await money('zzqq'), await page.locator('#mmsg').innerText())), at('money, no match says so'));
    await page.goto(base + '/uk/#money/donor-ben-peter-delo'); await page.waitForTimeout(400); ok(/^Ben Delo/.test(await panel()), at('money, another spelling opens the same donor'));
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at('money has no sideways scroll with a name open'));
    ok(!asked.some((u) => /unite%20|zzqq|CF10/i.test(u)), at('money, no request carries what was typed'));

    // An empty seat (after a resignation or a death) must not break the page.
    const gone = shapes.seats.find((s) => s[1] === 'Makerfield')[0];
    await page.route('**/uk/data/members.json', (r) => { const m = JSON.parse(JSON.stringify(members)); delete m.mps[gone]; r.fulfill({ json: m }); });
    await page.goto(base + '/uk/?empty#map'); await page.waitForTimeout(500);
    ok(/No member right now/.test(await find('Makerfield')), at('an empty seat says so'));
    ok(!problems.length, at('an empty seat causes no errors'));
    await page.close();
  }));

  // The floating bubbles never sit on the page's text, buttons or boxes, at any window width.
  await Promise.all([[390, 600, 760], [761, 900, 1024], [1100, 1200, 1280], [1366, 1440, 1600]].map(async (widths) => {
    for (const width of widths) {
      const page = await (await browser.newContext({ viewport: { width, height: width < 761 ? 844 : 900 }, reducedMotion: 'reduce' })).newPage();
      const covered = [];
      for (const v of ['home', 'map', 'vote', 'powers', 'money']) {
        await page.goto(base + '/uk/#' + v);
        await page.locator('.way-bubble').first().waitFor({ state: 'attached', timeout: 8000 });
        const q = { map: ['#q-map', 'CF10 1EP'], vote: ['#q-vote', 'FY8 1LW'], money: ['#q-money', 'Labour Party'] }[v];
        if (q) { await page.fill(q[0], q[1]); await page.press(q[0], 'Enter'); await page.locator(q[0]).blur(); }
        await page.waitForTimeout(400);
        covered.push(...await page.evaluate(async (view) => {
          const out = new Set(), strip = parseFloat(getComputedStyle(document.body, '::after').height) || 0, bottom = innerHeight - strip; // on phones the page ends at the solid strip
          for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight / 5)) {
            scrollTo(0, y); await new Promise((r) => setTimeout(r, 30));
            const bubbles = [...document.querySelectorAll('.wb-dock .way-bubble,.wb-bubs-l .way-bubble,.wb-thread-fab,.wb-floating,.wb-bubbles-toggle,.wb-bub-auth')].map((e) => e.getBoundingClientRect()).filter((b) => b.width);
            if (!bubbles.length) out.add(view + ': no bubbles found');
            const boxes = [...document.querySelectorAll('main input,main button,main .mapbox,main .panel,main table')].map((e) => [e.id || e.className || e.tagName, e.getBoundingClientRect()]);
            const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
            for (let n; (n = walk.nextNode());) { if (!n.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) boxes.push([n.data.trim().slice(0, 30), r]); }
            for (const [name, r] of boxes) if (r.width > 1 && bubbles.some((b) => r.left < b.right && r.right > b.left && r.top < Math.min(b.bottom, bottom) && Math.min(r.bottom, bottom) > b.top)) out.add(view + ': ' + name);
          }
          return [...out];
        }, v));
      }
      ok(!covered.length, width + ': no bubble covers the page' + (covered.length ? ': ' + covered.slice(0, 5).join(' | ') : ''));
      await page.close();
    }
  }));
  await browser.close(); server.close();
  console.log(fails ? fails + ' failed' : 'All passed');
  process.exit(fails ? 1 : 0);
})();
