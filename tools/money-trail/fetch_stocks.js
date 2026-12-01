// How the Stock trades tracker read the House reports (D302, Nov 28 2026). The cloud machine that builds this site cannot reach
// .gov hosts, so this ran in a browser tab open on https://disclosures-clerk.house.gov/ (same origin, public files, no key or sign-in):
//   1. fetch /public_disc/financial-pdfs/2025FD.zip and 2026FD.zip, open them in the page (DecompressionStream('deflate-raw')),
//      keep the rows with FilingType "P" (periodic transaction reports): 998 reports;
//   2. fetch each report PDF, /public_disc/ptr-pdfs/<Year>/<DocID>.pdf, about one a second;
//   3. for the 874 e-filed reports (DocID starting with 2), read the text with readPtr() below and keep [x, y, text] pieces
//      (the 124 paper reports are scanned pictures with no text);
//   4. gzip the pieces as JSON and copy them to the build machine, where stocks_parse.py turns them into stocks_house_trades.json.
// The e-filed PDFs use the PDF standard security handler with an empty password (anyone can open them), so readPtr() derives the
// RC4 key the way the PDF 1.7 standard (section 7.6.3) says, inflates each stream, maps glyph codes to text with each font's
// ToUnicode table, and records where each piece of text sits on the page.
window.md5 = (function () {
  function c(q, a, b, x, s, t) { a = (a + q + x + t) | 0; return (((a << s) | (a >>> (32 - s))) + b) | 0; }
  function ff(a, b, c_, d, x, s, t) { return c((b & c_) | (~b & d), a, b, x, s, t); }
  function gg(a, b, c_, d, x, s, t) { return c((b & d) | (c_ & ~d), a, b, x, s, t); }
  function hh(a, b, c_, d, x, s, t) { return c(b ^ c_ ^ d, a, b, x, s, t); }
  function ii(a, b, c_, d, x, s, t) { return c(c_ ^ (b | ~d), a, b, x, s, t); }
  return function (bytes) {
    const n = bytes.length, nb = ((n + 8) >> 6) + 1, x = new Int32Array(nb * 16);
    for (let i = 0; i < n; i++) x[i >> 2] |= bytes[i] << ((i % 4) * 8);
    x[n >> 2] |= 0x80 << ((n % 4) * 8); x[nb * 16 - 2] = n * 8;
    let a = 1732584193, b = -271733879, c_ = -1732584194, d = 271733878;
    for (let i = 0; i < x.length; i += 16) {
      const oa = a, ob = b, oc = c_, od = d;
      a = ff(a, b, c_, d, x[i], 7, -680876936); d = ff(d, a, b, c_, x[i + 1], 12, -389564586); c_ = ff(c_, d, a, b, x[i + 2], 17, 606105819); b = ff(b, c_, d, a, x[i + 3], 22, -1044525330);
      a = ff(a, b, c_, d, x[i + 4], 7, -176418897); d = ff(d, a, b, c_, x[i + 5], 12, 1200080426); c_ = ff(c_, d, a, b, x[i + 6], 17, -1473231341); b = ff(b, c_, d, a, x[i + 7], 22, -45705983);
      a = ff(a, b, c_, d, x[i + 8], 7, 1770035416); d = ff(d, a, b, c_, x[i + 9], 12, -1958414417); c_ = ff(c_, d, a, b, x[i + 10], 17, -42063); b = ff(b, c_, d, a, x[i + 11], 22, -1990404162);
      a = ff(a, b, c_, d, x[i + 12], 7, 1804603682); d = ff(d, a, b, c_, x[i + 13], 12, -40341101); c_ = ff(c_, d, a, b, x[i + 14], 17, -1502002290); b = ff(b, c_, d, a, x[i + 15], 22, 1236535329);
      a = gg(a, b, c_, d, x[i + 1], 5, -165796510); d = gg(d, a, b, c_, x[i + 6], 9, -1069501632); c_ = gg(c_, d, a, b, x[i + 11], 14, 643717713); b = gg(b, c_, d, a, x[i], 20, -373897302);
      a = gg(a, b, c_, d, x[i + 5], 5, -701558691); d = gg(d, a, b, c_, x[i + 10], 9, 38016083); c_ = gg(c_, d, a, b, x[i + 15], 14, -660478335); b = gg(b, c_, d, a, x[i + 4], 20, -405537848);
      a = gg(a, b, c_, d, x[i + 9], 5, 568446438); d = gg(d, a, b, c_, x[i + 14], 9, -1019803690); c_ = gg(c_, d, a, b, x[i + 3], 14, -187363961); b = gg(b, c_, d, a, x[i + 8], 20, 1163531501);
      a = gg(a, b, c_, d, x[i + 13], 5, -1444681467); d = gg(d, a, b, c_, x[i + 2], 9, -51403784); c_ = gg(c_, d, a, b, x[i + 7], 14, 1735328473); b = gg(b, c_, d, a, x[i + 12], 20, -1926607734);
      a = hh(a, b, c_, d, x[i + 5], 4, -378558); d = hh(d, a, b, c_, x[i + 8], 11, -2022574463); c_ = hh(c_, d, a, b, x[i + 11], 16, 1839030562); b = hh(b, c_, d, a, x[i + 14], 23, -35309556);
      a = hh(a, b, c_, d, x[i + 1], 4, -1530992060); d = hh(d, a, b, c_, x[i + 4], 11, 1272893353); c_ = hh(c_, d, a, b, x[i + 7], 16, -155497632); b = hh(b, c_, d, a, x[i + 10], 23, -1094730640);
      a = hh(a, b, c_, d, x[i + 13], 4, 681279174); d = hh(d, a, b, c_, x[i], 11, -358537222); c_ = hh(c_, d, a, b, x[i + 3], 16, -722521979); b = hh(b, c_, d, a, x[i + 6], 23, 76029189);
      a = hh(a, b, c_, d, x[i + 9], 4, -640364487); d = hh(d, a, b, c_, x[i + 12], 11, -421815835); c_ = hh(c_, d, a, b, x[i + 15], 16, 530742520); b = hh(b, c_, d, a, x[i + 2], 23, -995338651);
      a = ii(a, b, c_, d, x[i], 6, -198630844); d = ii(d, a, b, c_, x[i + 7], 10, 1126891415); c_ = ii(c_, d, a, b, x[i + 14], 15, -1416354905); b = ii(b, c_, d, a, x[i + 5], 21, -57434055);
      a = ii(a, b, c_, d, x[i + 12], 6, 1700485571); d = ii(d, a, b, c_, x[i + 3], 10, -1894986606); c_ = ii(c_, d, a, b, x[i + 10], 15, -1051523); b = ii(b, c_, d, a, x[i + 1], 21, -2054922799);
      a = ii(a, b, c_, d, x[i + 8], 6, 1873313359); d = ii(d, a, b, c_, x[i + 15], 10, -30611744); c_ = ii(c_, d, a, b, x[i + 6], 15, -1560198380); b = ii(b, c_, d, a, x[i + 13], 21, 1309151649);
      a = ii(a, b, c_, d, x[i + 4], 6, -145523070); d = ii(d, a, b, c_, x[i + 11], 10, -1120210379); c_ = ii(c_, d, a, b, x[i + 2], 15, 718787259); b = ii(b, c_, d, a, x[i + 9], 21, -343485551);
      a = (a + oa) | 0; b = (b + ob) | 0; c_ = (c_ + oc) | 0; d = (d + od) | 0;
    }
    const out = new Uint8Array(16); [a, b, c_, d].forEach((v, k) => { for (let j = 0; j < 4; j++) out[k * 4 + j] = (v >>> (8 * j)) & 255; });
    return out;
  };
})();
window.rc4 = (key, data) => { const s = new Uint8Array(256); for (let i = 0; i < 256; i++) s[i] = i; let j = 0; for (let i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]]; } const out = new Uint8Array(data.length); let i = 0; j = 0; for (let k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; out[k] = data[k] ^ s[(s[i] + s[j]) & 255]; } return out; };
const PAD = [0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A];
const hex = h => { h = h.replace(/\s/g, ''); const o = new Uint8Array(h.length >> 1); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; };
const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
const inflate = async d => new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
window.readPtr = async function (bytes) {
  const L = new TextDecoder('latin1').decode(bytes);
  const objs = {}; const re = /(\d+) (\d+) obj\b/g; let m;
  while ((m = re.exec(L))) { const st = m.index + m[0].length, en = L.indexOf('endobj', st); objs[m[1]] = { gen: +m[2], s: st, e: en, txt: L.slice(st, Math.min(en, st + 4000)) }; re.lastIndex = en; }
  let key = null;
  const enc = /\/Encrypt\s+(\d+) 0 R/.exec(L);
  if (enc) {
    const E = objs[enc[1]].txt, O = hex(/\/O\s*<([0-9A-Fa-f\s]+)>/.exec(E)[1]), P = +/\/P\s+(-?\d+)/.exec(E)[1], len = (+(/\/Length\s+(\d+)/.exec(E) || [0, 40])[1]) / 8, R = +/\/R\s+(\d+)/.exec(E)[1];
    const id0 = hex(/\/ID\s*\[\s*<([0-9A-Fa-f\s]+)>/.exec(L)[1]);
    const p4 = new Uint8Array([P & 255, (P >> 8) & 255, (P >> 16) & 255, (P >>> 24) & 255]);
    let k = md5(cat(new Uint8Array(PAD), O.slice(0, 32), p4, id0));
    if (R >= 3) for (let i = 0; i < 50; i++) k = md5(k.slice(0, len));
    key = k.slice(0, len);
  }
  async function stream(num) {
    const o = objs[num]; if (!o) return null;
    const si = L.indexOf('stream', o.s); if (si < 0 || si > o.e) return null;
    let a = si + 6; if (L[a] === '\r') a++; if (L[a] === '\n') a++;
    const lm = /\/Length\s+(\d+)(\s+0\s+R)?/.exec(L.slice(o.s, si));
    let len = lm && !lm[2] ? +lm[1] : L.lastIndexOf('endstream', o.e) - a;
    let d = bytes.subarray(a, a + len);
    if (key) { const ok = md5(cat(key, new Uint8Array([num & 255, (num >> 8) & 255, (num >> 16) & 255, o.gen & 255, (o.gen >> 8) & 255]))).slice(0, Math.min(key.length + 5, 16)); d = rc4(ok, d); }
    if (/\/FlateDecode/.test(L.slice(o.s, si))) d = await inflate(d);
    return new TextDecoder('latin1').decode(d);
  }
  const cmaps = {};
  async function cmapOf(fontNum) {
    if (cmaps[fontNum]) return cmaps[fontNum];
    const t = objs[fontNum].txt, tu = /\/ToUnicode\s+(\d+) 0 R/.exec(t), map = {};
    if (tu) {
      const s = await stream(tu[1]);
      for (const b of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const x of b[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map[parseInt(x[1], 16)] = u16(x[2]);
      for (const b of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) for (const x of b[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<([0-9A-Fa-f]+)>|\[([^\]]*)\])/g)) {
        const lo = parseInt(x[1], 16), hi = parseInt(x[2], 16);
        if (x[4]) { const base = parseInt(x[4], 16); for (let c = lo; c <= hi; c++) map[c] = String.fromCharCode(base + c - lo); }
        else { const arr = [...x[5].matchAll(/<([0-9A-Fa-f]+)>/g)]; for (let c = lo; c <= hi; c++) map[c] = arr[c - lo] ? u16(arr[c - lo][1]) : ''; }
      }
    }
    return (cmaps[fontNum] = map);
  }
  function u16(h) { let s = ''; for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return s; }
  function fontsIn(txt) { const f = {}; const fm = /\/Font\s*<<([^>]*)>>/.exec(txt); if (fm) for (const x of fm[1].matchAll(/\/(\S+?)\s+(\d+) 0 R/g)) f[x[1]] = x[2]; return f; }
  // content holders: page contents and form XObjects
  const out = [];
  const pages = Object.keys(objs).filter(n => /\/Type\s*\/Page\b/.test(objs[n].txt));
  async function run(num, fonts, depth) {
    const s = await stream(num); if (s == null) return;
    const xo = {}; const xm = /\/XObject\s*<<([^>]*)>>/.exec(objs[num].txt); if (xm) for (const x of xm[1].matchAll(/\/(\S+?)\s+(\d+) 0 R/g)) xo[x[1]] = x[2];
    const tok = s.match(/<[0-9A-Fa-f\s]*>|\((?:\\.|[^\\)])*\)|\[|\]|\/[^\s\/\[\]<>()]+|-?\d*\.?\d+|[A-Za-z'"*]+/g) || [];
    let st = [], font = null, tx = 0, ty = 0, lx = 0, ly = 0, lead = 0, arr = null;
    const show = async str => { const map = font ? await cmapOf(fonts[font]) : {}; let t = ''; if (str[0] === '<') { const h = str.slice(1, -1).replace(/\s/g, ''); for (let i = 0; i < h.length; i += 4) { const c = parseInt(h.substr(i, 4), 16); t += map[c] != null ? map[c] : ''; } } else t = str.slice(1, -1).replace(/\\(.)/g, '$1'); return t; };
    for (const t of tok) {
      if (t === '[') { arr = []; continue; }
      if (t === ']') { st.push(arr); arr = null; continue; }
      if (arr) { arr.push(t); continue; }
      if (/^[A-Za-z'"*]+$/.test(t) && !/^(true|false|null)$/.test(t)) {
        const op = t;
        if (op === 'BT') { tx = ty = lx = ly = 0; }
        else if (op === 'Tf') font = String(st[st.length - 2]).slice(1);
        else if (op === 'Td' || op === 'TD') { lx += +st[st.length - 2]; ly += +st[st.length - 1]; tx = lx; ty = ly; if (op === 'TD') lead = -st[st.length - 1]; }
        else if (op === 'Tm') { lx = tx = +st[st.length - 2]; ly = ty = +st[st.length - 1]; }
        else if (op === 'TL') lead = +st[st.length - 1];
        else if (op === 'T*') { ly -= lead; tx = lx; ty = ly; }
        else if (op === 'Tj' || op === "'") { if (op === "'") { ly -= lead; tx = lx; ty = ly; } out.push([Math.round(tx), Math.round(ty), await show(st[st.length - 1])]); }
        else if (op === 'TJ') { let t2 = ''; for (const x of st[st.length - 1] || []) if (x[0] === '<' || x[0] === '(') t2 += await show(x); out.push([Math.round(tx), Math.round(ty), t2]); }
        else if (op === 'Do' && depth < 3) { const nm = String(st[st.length - 1]).slice(1); if (xo[nm] && /\/Subtype\s*\/Form/.test(objs[xo[nm]].txt)) { out.push(['FORM']); await run(xo[nm], Object.assign({}, fonts, fontsIn(objs[xo[nm]].txt)), depth + 1); } }
        st = []; continue;
      }
      st.push(t);
    }
  }
  for (const p of pages) {
    out.push(['PAGE']);
    const pt = objs[p].txt, fonts = fontsIn(pt);
    const cm = /\/Contents\s+(\d+) 0 R/.exec(pt);
    const ca = /\/Contents\s*\[([^\]]*)\]/.exec(pt);
    const cs = cm ? [cm[1]] : ca ? [...ca[1].matchAll(/(\d+) 0 R/g)].map(x => x[1]) : [];
    // page XObjects are named in the page's own resources
    objs[p].txtRes = pt;
    for (const c of cs) { const save = objs[c].txt; objs[c].txt = save + pt; await run(c, fonts, 0); objs[c].txt = save; }
  }
  return out;
};
// Small-capital letters in the report headings have no text mapping and come out as \u0000; they are dropped, and empty pieces too.
window.slim = r => { const o = []; for (const t of r) { if (t[0] === 'PAGE') { o.push(['P']); continue; } if (t[0] === 'FORM') continue; const s = t[2].replace(/\u0000/g, ''); if (s.trim()) o.push([t[0], t[1], s]); } return o; };
