// Opens a finished page in a real browser, at computer and phone size, takes pictures and lists what looks wrong.
//   node look.js page.html [folder for the pictures]
// It uses the Chrome, Edge or Chromium already on this computer, in a separate empty profile. Needs Node 22 or newer.
const { spawn, spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const WINDOWS = process.platform === 'win32';
function findBrowser() {
  const e = process.env, there = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
  if (WINDOWS) return [e.PROGRAMFILES, e['PROGRAMFILES(X86)'], e.LOCALAPPDATA].filter(Boolean).flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')]).find(there);
  if (process.platform === 'darwin') return ['Google Chrome', 'Microsoft Edge', 'Chromium'].map(n => `/Applications/${n}.app/Contents/MacOS/${n}`).find(there);
  return ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap(n => (e.PATH || '').split(':').map(d => path.join(d, n))).find(there);
}
const SIZES = [{ name: 'computer', w: 1280, h: 850 }, { name: 'phone', w: 390, h: 800 }];
const PAGE = 'https://draft.test/';
// This browser draws 3D without a graphics card. A heavy scene gets a rest between frames, and stops while a tall picture is taken.
const REST = `(() => { const raf = window.requestAnimationFrame.bind(window), off = window.cancelAnimationFrame.bind(window), held = new Map(); let asked = 0, slow = 0, n = 1e9; window.__still = false;
  const go = (id, f) => { if (window.__still) return void held.set(id, setTimeout(go, 150, id, f)); const from = performance.now(); held.set(id, 'r' + raf(t => { if (!held.delete(id)) return; const took = performance.now() - from; slow = took > 90 ? Math.min(took * 2, 1500) : slow * 0.8; f(t); })); };
  window.requestAnimationFrame = f => { const id = ++n; if (slow > 60 || window.__still) held.set(id, setTimeout(go, slow || 150, id, f)); else go(id, f); return id; };
  window.cancelAnimationFrame = id => { const h = held.get(id); if (typeof h === 'string') off(+h.slice(1)); else clearTimeout(h); held.delete(id); };
  Object.defineProperty(window, 'devicePixelRatio', { get: () => 0.6 }); })()`;
const wait = ms => new Promise(r => setTimeout(r, ms));
// The page is written by an AI, so its browser may only reach public web addresses.
const isPublic = u => { try { const h = new URL(u); return h.protocol === 'https:' && h.hostname.includes('.') && !/^[\d.]+$|^\[|\.(local|lan|internal|home|test|localhost)$/i.test(h.hostname); } catch { return false; } };

// Runs inside the page
function measure(W) {
  const short = s => '"' + s.replace(/\s+/g, ' ').trim().slice(0, 50) + '"';
  const st = document.createElement('style'); st.textContent = '*{pointer-events:auto!important}'; document.head.append(st);
  const alpha = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return 1; const p = m[1].split(/[ ,/]+/); return p.length > 3 ? parseFloat(p[3]) : 1; };
  const up = (e, f) => { for (; e && e !== document.documentElement; e = e.parentElement) if (f(e, getComputedStyle(e))) return e; return null; };
  const leaves = [], cut = [], never = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement, text = n.textContent.trim();
    if (text.length < 2 || !e || e.closest('script,style,noscript,template,svg,details:not([open]) > :not(summary)')) continue;
    if (!e.checkVisibility({ visibilityProperty: true })) continue;
    if (up(e, (x, s) => s.position === 'fixed' || s.position === 'sticky')) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()].filter(q => q.width > 3 && q.height > 3);
    if (!rects.length) continue;
    if (e.closest('.sr-only,.visually-hidden') || up(e, (x, s) => /hidden|clip/.test(s.overflow + s.overflowY) && x.getBoundingClientRect().height < 4)) continue;
    let o = 1; up(e, (x, s) => { o *= parseFloat(s.opacity); return false; });
    const cs = getComputedStyle(e);
    const moving = up(e, (x, s) => /infinite/.test(s.animationIterationCount) && s.animationName !== 'none' || /auto|scroll/.test(s.overflowX) && x.scrollWidth > x.clientWidth + 4);
    if (o < 0.05) { if (text.length > 15 && !e.closest('[aria-hidden=true]') && !moving) never.push(short(text)); continue; }
    if (o * alpha(cs.color) < 0.15 || (alpha(cs.webkitTextFillColor) < 0.15 && cs.backgroundClip !== 'text' && cs.webkitBackgroundClip !== 'text')) continue;
    if (!moving && !e.closest('[aria-hidden=true]') && rects.some(q => q.right > W + 6 || q.left < -6) && rects.some(q => q.right > 0 && q.left < W)) cut.push(short(text));
    if (!moving) for (const q of rects) leaves.push({ e, text, t: q.top + scrollY, b: q.bottom + scrollY, l: q.left, r: q.right });
  }
  const over = [], pairs = new Set(); leaves.sort((a, b) => a.t - b.t);
  const covered = (a, b, x, y) => {            // is there something solid between the two texts?
    scrollTo({ top: y - innerHeight / 2, behavior: 'instant' });
    const stack = document.elementsFromPoint(x, y - scrollY), i = stack.indexOf(a.e), j = stack.indexOf(b.e);
    if (i < 0 || j < 0) return true;
    return stack.slice(Math.min(i, j), Math.max(i, j)).some(k => { const s = getComputedStyle(k); return alpha(s.backgroundColor) > 0.85 && parseFloat(s.opacity) > 0.85; });
  };
  for (let i = 0; i < leaves.length; i++) for (let k = i + 1; k < leaves.length && leaves[k].t < leaves[i].b; k++) {
    const a = leaves[i], b = leaves[k]; if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    // a line of text is taller than its letters, so only the middle 60% counts
    const pad = q => (q.b - q.t) * 0.2, l = Math.max(a.l, b.l), r = Math.min(a.r, b.r), t = Math.max(a.t + pad(a), b.t + pad(b)), m = Math.min(a.b - pad(a), b.b - pad(b));
    if (r - l < 8 || m - t < 4) continue;
    const id = [short(a.text), short(b.text)].sort().join(); if (pairs.has(id)) continue; pairs.add(id);
    if (!covered(a, b, (l + r) / 2, (t + m) / 2)) over.push(short(a.text) + ' and ' + short(b.text));
  }
  scrollTo({ top: 0, behavior: 'instant' });
  const dead = [...document.querySelectorAll('a')].filter(a => a.checkVisibility({ visibilityProperty: true })).filter(a => { const h = a.getAttribute('href'); return h === '' || h === '#' || (h && /^#./.test(h) && !/^#top$/i.test(h) && !document.getElementById(decodeURIComponent(h.slice(1)))); }).map(a => short(a.textContent || a.getAttribute('aria-label') || 'a link'));
  const broken = [...document.images].filter(i => i.checkVisibility() && i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => ({ alt: i.alt, src: i.currentSrc.slice(0, 80) }));
  const doc = document.documentElement, slide = getComputedStyle(doc).overflowX, slideB = getComputedStyle(document.body).overflowX;
  st.remove();
  return { wide: doc.scrollWidth > W + 4 && !/hidden|clip/.test(slide + slideB) ? doc.scrollWidth - W : 0, cut: [...new Set(cut)], over, never: [...new Set(never)], dead: [...new Set(dead)], broken, height: Math.max(doc.scrollHeight, document.body.scrollHeight), letters: document.body.innerText.trim().length };
}
async function menu() {
  const seen = () => [...document.querySelectorAll('a')].filter(a => { const r = a.getBoundingClientRect(); let o = 1; for (let e = a; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return a.checkVisibility({ visibilityProperty: true }) && o > 0.5 && r.width > 1 && r.top >= -2 && r.top < innerHeight && r.left >= -2 && r.left < innerWidth && [a, ...a.querySelectorAll('*')].includes(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).length;
  const b = [...document.querySelectorAll('button,[role=button]')].find(x => x.checkVisibility({ visibilityProperty: true }) && x.getBoundingClientRect().top < 160 && x.getBoundingClientRect().width > 0 && /menu|nav|burger/i.test([x.id, x.className, x.getAttribute('aria-label'), x.getAttribute('aria-controls')].join(' ')));
  if (!b) return null;
  const before = seen(); b.click(); await new Promise(r => setTimeout(r, 900)); const after = seen(); b.click();
  return after > before;
}

async function look(html, dir, opt = {}) {
  const chrome = opt.browser || findBrowser(); if (!chrome) throw new Error('there is no Chrome, Edge or Chromium on this computer');
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'look-'));
  const proc = spawn(chrome, ['--headless=new', ...(process.env.FACTORY_NO_SANDBOX ? ['--no-sandbox'] : []), '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--hide-scrollbars', '--no-first-run', '--use-mock-keychain', '--remote-debugging-port=0', '--user-data-dir=' + home, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: !WINDOWS, env: WINDOWS ? process.env : { ...process.env, HOME: home } });
  let ws; const gone = new Promise(r => proc.once('close', r));
  try {
    const url = await new Promise((res, rej) => { let s = ''; const t = setTimeout(() => rej(new Error('the browser did not start')), 20000); proc.on('error', rej); proc.on('close', c => rej(new Error('the browser stopped: ' + c + ' ' + s.slice(-200)))); proc.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); res(m[0]); } }); });
    ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no connection to the browser')); });
    let id = 0; const calls = new Map(); let onEvent = () => {};
    const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const n = ++id, t = setTimeout(() => { calls.delete(n); rej(new Error(method + ' took too long')); }, 60000); calls.set(n, { res: v => { clearTimeout(t); res(v); }, rej: e => { clearTimeout(t); rej(e); } }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const c = calls.get(d.id); calls.delete(d.id); if (c) d.error ? c.rej(new Error(d.error.message)) : c.res(d.result); } else onEvent(d); };
    const found = [], notes = [], pictures = [], pieces = [], moments = [], heights = {}; let phoneFrom = 0;
    fs.mkdirSync(dir, { recursive: true });
    for (const size of SIZES) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId), errors = [], lost = [], kinds = new Map(); let loaded = false; const busy = new Set();
      onEvent = d => {
        if (d.sessionId !== sessionId) return; const p = d.params;
        if (d.method === 'Fetch.requestPaused') { const u = p.request.url;
          if (u === PAGE) s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(html).toString('base64') }).catch(() => {});
          else if (isPublic(u)) s('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
          else s('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }).catch(() => {}); }
        if (d.method === 'Page.loadEventFired') loaded = true;
        if (d.method === 'Runtime.exceptionThrown') errors.push((p.exceptionDetails.exception?.description || p.exceptionDetails.text).split('\n')[0].slice(0, 160));
        if (d.method === 'Network.requestWillBeSent') { kinds.set(p.requestId, [p.type, p.request.url]); if (!/^(data|blob):/.test(p.request.url)) busy.add(p.requestId); }
        if (d.method === 'Network.loadingFinished') busy.delete(p.requestId);
        if (d.method === 'Network.loadingFailed') { busy.delete(p.requestId); const k = kinds.get(p.requestId); if (k && !p.canceled) lost.push(k); }
        if (d.method === 'Network.responseReceived' && p.response.status >= 400) lost.push(kinds.get(p.requestId) || [p.type, p.response.url]);
      };
      const run = (f, arg) => s('Runtime.evaluate', { expression: `(${f})(${arg === undefined ? '' : JSON.stringify(arg)})`, awaitPromise: true, returnByValue: true }).then(r => { if (r.exceptionDetails) throw new Error('measuring failed: ' + (r.exceptionDetails.exception?.description || '').slice(0, 200)); return r.result.value; });
      await s('Emulation.setDeviceMetricsOverride', { width: size.w, height: size.h, deviceScaleFactor: 1, mobile: size.name === 'phone' });
      for (const m of ['Page', 'Runtime', 'Network']) await s(m + '.enable');
      await s('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
      await s('Page.addScriptToEvaluateOnNewDocument', { source: REST });
      await s('Page.navigate', { url: PAGE });
      for (let t = 0; t < 100 && !(loaded && !busy.size); t++) await wait(200);           // up to 20 seconds
      await run(async () => { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 4000))]); for (let y = 0; y < document.documentElement.scrollHeight && y < 30000; y += innerHeight * 0.6) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 130)); } scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 1300)); });
      const m = await run(measure, size.w);
      if (m.never.length) {      // a slow moment can hide text that does appear, so look twice before saying so
        await run(async () => { for (let y = 0; y < document.documentElement.scrollHeight && y < 30000; y += innerHeight * 0.5) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 300)); } scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 1500)); });
        const again = await run(measure, size.w); m.never = m.never.filter(t => again.never.includes(t));
      }
      const on = ` (${size.name} size)`;
      const add = (list, text, n = 3) => { if (list.length) found.push(`${text}: ${list.slice(0, n).join('; ')}${list.length > n ? ` and ${list.length - n} more` : ''}${on}`); };
      if (m.letters < 200) found.push('the page is almost empty' + on);
      if (m.wide) found.push(`the page is ${m.wide}px too wide, so it slides sideways` + on);
      add(m.over, 'text sits on top of other text'); add(m.cut, 'text is cut off at the edge'); add(m.never, 'text never becomes visible'); add(m.dead, 'links that go nowhere');
      for (const b of m.broken) found.push(`picture did not load: ${b.alt || b.src}` + on);
      for (const [type, u] of lost) { const h = (() => { try { return new URL(u).hostname; } catch { return u; } })(); if (h === 'draft.test' && type !== 'Image') continue; (type === 'Stylesheet' && /fonts\.googleapis/.test(h) ? found : notes).push(type === 'Stylesheet' && /fonts\.googleapis/.test(h) ? `the Google Fonts link does not work, so the page shows a plain font. Correct its address: ${u.slice(0, 200)}` : `${type} did not load from ${h}` + on); }
      add([...new Set(errors)], 'an error in the page script');
      const file = path.join(dir, size.name + '.jpg'), h = Math.min(m.height, 8000); heights[size.name] = m.height; if (size.name === 'phone') phoneFrom = pieces.length;
      await s('Emulation.setDeviceMetricsOverride', { width: size.w, height: size.h, deviceScaleFactor: 1, mobile: size.name === 'phone' });
      await run(() => { window.__still = true; });
      try {
        const { data } = await s('Page.captureScreenshot', { format: 'jpeg', quality: 72, captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.w, height: h, scale: 1 } });
        fs.writeFileSync(file, Buffer.from(data, 'base64')); pictures.push(file);
      } catch (e) { notes.push('no full picture: ' + e.message + on); }
      // Smaller pieces, top to bottom, so an AI can see the details
      if (opt.pieces) { const [step, most, scale] = size.name === 'phone' ? [1700, 2, 0.8] : [1500, 4, 0.6]; for (let y = 0, i = 0; y < h && i < most; y += step, i++) pieces.push((await s('Page.captureScreenshot', { format: 'jpeg', quality: 70, captureBeyondViewport: true, clip: { x: 0, y, width: size.w, height: Math.min(step, h - y), scale } })).data); }
      await run(() => { window.__still = false; });
      // A page that moves with the scroll looks different on the way down, so photograph the way down too
      if (opt.pieces && await run(() => !!document.querySelector('canvas') || [...document.querySelectorAll('body *')].some(e => getComputedStyle(e).position === 'sticky' && e.offsetHeight > innerHeight * 0.6))) {
        const n = size.name === 'phone' ? 3 : 7;
        for (let i = 0; i < n; i++) {
          await run(async p => { scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * p, behavior: 'instant' }); await new Promise(r => setTimeout(r, 1400)); }, i / (n - 1));
          await run(() => { window.__still = true; });
          const { data } = await s('Page.captureScreenshot', { format: 'jpeg', quality: 55 });      // the screen as it is, no resizing: that is slow without a graphics card
          await run(() => { window.__still = false; });
          fs.writeFileSync(path.join(dir, `moment-${size.name}-${i + 1}.jpg`), Buffer.from(data, 'base64')); moments.push(data);
        }
        await run(() => scrollTo({ top: 0, behavior: 'instant' }));
      }
      if (size.name === 'phone' && (await run(menu)) === false) found.push('the phone menu button does nothing');
      await send('Target.closeTarget', { targetId });
    }
    // The same fault on both sizes is one fault
    const key = x => x.replace(/ \((computer|phone) size\)$/, ''), one = l => l.filter((x, i) => l.findIndex(y => key(y) === key(x)) === i).map(x => l.filter(y => key(y) === key(x)).length > 1 ? key(x) : x);
    return { found: one(found), notes: one(notes), pictures, pieces, moments, heights, phoneFrom };
  } finally { try { ws && ws.close(); } catch {} try { if (WINDOWS) spawnSync('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }); else process.kill(-proc.pid, 'SIGKILL'); } catch {} proc.stderr.destroy(); proc.unref(); await Promise.race([gone, wait(3000)]); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* Windows can be slow to let go */ } }
}
module.exports = { look, findBrowser };
if (require.main === module) look(fs.readFileSync(process.argv[2], 'utf8'), process.argv[3] || 'pictures').then(({ pieces, moments, ...r }) => console.log(JSON.stringify(r, null, 1))).catch(e => { console.error(e.message); process.exit(1); });
