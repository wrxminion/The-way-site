// The floating bubbles never sit on a page's text, buttons or boxes (D383). Opens one page of every layout at five window widths.
// Usage: node tools/test-bubble-room.js [page ...]    (needs the `playwright` package and a Chromium; CHROME=/path to choose one)
// The room itself is the D383 block at the end of site/members/waybar.css. /uk/ has its own test in tools/test-uk.js.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', 'site');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
const WIDTHS = [390, 761, 1024, 1200, 1440];
const PAGES = process.argv.length > 2 ? process.argv.slice(2) : ['/', '/404.html', '/ai/deep-dive/', '/case-studies/', '/case-studies/massachusetts-question-5.html', '/cases/',
  '/cases/hawks-nest.html', '/cases/iowa-lead-azide-detonation.html', '/development/methods/', '/get-involved/barriers-to-running/', '/get-involved/contact-your-senator/',
  '/government/courts/judges/dale-alan-drozd.html', '/government/executive/', '/guide-fl/measures/amendment-1.html', '/guide-ky/local/green.html', '/guide/candidates/jodie-barr.html',
  '/how-government-works.html', '/lookup/', '/map-tn/', '/map-tn/SOURCES.html', '/map/', '/members/screenshot-help.html', '/money-trail/', '/money-trail/follow.html', '/money-trail/nonprofits.html', '/news/',
  '/research-press.html', '/research/', '/results/', '/search/', '/states/', '/states/pennsylvania.html', '/teacher-parent.html', '/timeline/', '/timeline/war/', '/vote/', '/walk-with-everyone.html'];
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

// Runs in the page. The bubbles are fixed, so anything that starts inside a bubble column and can scroll down to it ends up under a bubble.
function covered() {
  const SKIP = '.wb-dock,.wb-bubs-l,.wb-rise,#waybar,.hb-bar,.michi-buoy,.sr,[aria-hidden=true]', out = new Set();
  const bubbles = [...document.querySelectorAll('.wb-dock .way-bubble,.wb-bubs-l .way-bubble,.wb-thread-fab,.wb-floating,.wb-bubbles-toggle,.wb-bub-auth')].map((e) => e.getBoundingClientRect()).filter((b) => b.width);
  if (!bubbles.length) return ['no bubbles found'];
  const styles = new Map(), css = (e) => styles.get(e) || (styles.set(e, getComputedStyle(e)), styles.get(e));
  for (const e of document.querySelectorAll('.otp-jump,.wf-sheet-btn,.bp-dock,.wh-stack')) { // a page's own floating buttons
    const r = e.getBoundingClientRect();
    if (r.width && bubbles.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top)) out.add('floating button .' + e.className);
  }
  if (document.documentElement.scrollWidth > innerWidth && !document.querySelector('.sg-wrap')) out.add('the page scrolls sideways');
  if (innerWidth <= 760) { // phones: the bubbles sit inside the solid strip, and the page ends above it
    const strip = parseFloat(getComputedStyle(document.documentElement, '::after').height) || 0;
    if (bubbles.some((b) => b.top < innerHeight - strip) || parseFloat(css(document.body).paddingBottom) < strip) out.add('a bubble is outside the bottom strip');
    return [...out];
  }
  const side = (left) => bubbles.filter((b) => (b.left < innerWidth / 2) === left);
  const L = Math.max(...side(true).map((b) => b.right)), R = Math.min(...side(false).map((b) => b.left));
  const topL = Math.min(...side(true).map((b) => b.top)), topR = Math.min(...side(false).map((b) => b.top));
  const look = (e, r, name) => {
    if (r.width < 2 || r.height < 2 || e.closest(SKIP) || css(e).visibility === 'hidden') return;
    let x = r.left, y = r.right;
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      if (css(p).position === 'fixed') return;
      if (css(p).overflowX !== 'visible') { const c = p.getBoundingClientRect(); x = Math.max(x, c.left); y = Math.min(y, c.right); }
    }
    const end = scrollY + r.bottom;
    if (y - x > 2 && y > 0 && x < innerWidth && ((x < L && end > topL) || (y > R && end > topR))) out.add(name);
  };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    if (!n.data.trim() || /SCRIPT|STYLE/.test(n.parentElement.tagName)) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) look(n.parentElement, r, '"' + n.data.trim().slice(0, 30) + '"');
  }
  for (const e of document.querySelectorAll('main *,body>:not(main) *')) {
    const c = css(e), r = e.getBoundingClientRect();
    if (r.width < innerWidth - 20 && (/^(INPUT|BUTTON|SELECT|TEXTAREA|TABLE|IMG)$/.test(e.tagName) || parseFloat(c.borderLeftWidth) || c.backgroundColor !== 'rgba(0, 0, 0, 0)')) look(e, r, e.tagName + '.' + String(e.className));
  }
  return [...out];
}

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port, jobs = [...PAGES];
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  let fails = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let p; (p = jobs.shift());) {
      const page = await browser.newPage({ viewport: { width: WIDTHS[0], height: 844 }, reducedMotion: 'reduce' });
      await page.route((u) => !u.href.startsWith(base), (r) => r.abort());
      await page.goto(base + p);
      await page.locator('.way-bubble').first().waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: width < 761 ? 844 : 900 });
        await page.waitForTimeout(400);
        const bad = await page.evaluate(covered);
        if (bad.length) { fails++; console.log(`FAIL: ${p} at ${width}: ${bad.slice(0, 4).join(' | ')}`); }
      }
      await page.close();
    }
  }));
  await browser.close(); server.close();
  console.log(fails ? fails + ' failed' : `All passed: ${PAGES.length} pages at ${WIDTHS.join(', ')}`);
  process.exit(fails ? 1 : 0);
})();
