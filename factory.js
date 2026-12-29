#!/usr/bin/env node
// A small website factory. A row in a Baserow table goes in, a finished one-page website comes out.
//
//   node factory.js check                    are the settings right? Builds nothing, costs nothing
//   node factory.js add "Name" "Request"     put a request in the table
//   node factory.js status [row]             the last five requests, or one of them
//   node factory.js publish 12               put the saved page from row 12 online, after you've read and changed it
//   node factory.js once                     build what is waiting, then stop
//   node factory.js                          keep looking, every 5 seconds
//
// Needs Node 22 or newer. Nothing to install.
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const { RULES, takeHtml, checkPage, findClaims } = require('./rules.js'), { look, findBrowser } = require('./look.js');

const HOME = process.env.FACTORY_HOME || __dirname, SITES = path.join(HOME, 'sites'), STATE = path.join(SITES, 'state.json');
const wait = ms => new Promise(r => setTimeout(r, ms));
class Stop extends Error {}      // something the owner has to fix

function settings() {
  const file = path.join(HOME, 'settings.txt'), s = {};
  if (!fs.existsSync(file)) throw new Stop('There is no settings.txt yet. Copy settings.example.txt, name the copy settings.txt and fill it in.');
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) s[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2'); }
  const missing = ['BASEROW_TOKEN', 'BASEROW_TABLE', 'OPENROUTER_KEY'].filter(k => !s[k]);
  if (missing.length) throw new Stop(`settings.txt is missing: ${missing.join(', ')}`);
  s.BASEROW_URL = (s.BASEROW_URL || 'https://api.baserow.io').replace(/\/+$/, '');
  s.AI_URL = (s.AI_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  s.MODEL ||= 'moonshotai/kimi-k3';
  s.BUILDS_A_DAY = Number(s.BUILDS_A_DAY || 5);
  s.ROUNDS = Math.min(3, Math.max(0, Number(s.ROUNDS || 2) || 0));
  s.BROWSER = /^no(ne)?$/i.test(s.BROWSER || '') ? '' : s.BROWSER || findBrowser() || '';
  return s;
}

// ---- The table ----
async function table(s, what = '', method = 'GET', body) {
  const [p, q] = what.split('?');
  let r;
  try {
    r = await fetch(`${s.BASEROW_URL}/api/database/rows/table/${s.BASEROW_TABLE}/${p}?user_field_names=true${q ? '&' + q : ''}`, {
      method, headers: { Authorization: `Token ${s.BASEROW_TOKEN}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  } catch { throw new Error(`I can't reach Baserow at ${s.BASEROW_URL}.`); }
  if (r.status === 401 || r.status === 403) throw new Stop('Baserow refused the token. Check BASEROW_TOKEN, and that the token may read, create and update this table.');
  if (r.status === 404) throw new Stop('Baserow has no such table or row. Check BASEROW_TABLE.');
  if (!r.ok) throw new Error(`Baserow answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const status = row => (row.Status && typeof row.Status === 'object' ? row.Status.value : row.Status) || '';
async function rows(s) {
  const all = [];
  for (let page = 1; ; page++) { const d = await table(s, `?size=200&page=${page}`); all.push(...d.results); if (!d.next) return all; }
}
const update = (s, id, fields) => table(s, `${id}/`, 'PATCH', fields);

// ---- The AI ----
async function ask(s, messages) {
  const r = await fetch(`${s.AI_URL}/chat/completions`, {
    method: 'POST', headers: { Authorization: `Bearer ${s.OPENROUTER_KEY}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20 * 60000),
    body: JSON.stringify({ model: s.MODEL, messages, stream: true, max_tokens: 64000 }) });
  if (r.status === 401) throw new Stop('OpenRouter refused the key. Check OPENROUTER_KEY.');
  if (r.status === 402) throw new Stop('OpenRouter says there is no credit left.');
  if (!r.ok) throw new Error(`The AI answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  let text = '', rest = '';
  const take = line => {
    if (!line.startsWith('data:') || line.includes('[DONE]')) return;
    const d = JSON.parse(line.slice(5));
    if (d.error) throw new Error(`The AI stopped: ${d.error.message || 'unknown error'}`);
    text += d.choices?.[0]?.delta?.content || '';
  };
  const decoder = new TextDecoder();
  for await (const part of r.body) { rest += decoder.decode(part, { stream: true }); const lines = rest.split('\n'); rest = lines.pop(); lines.forEach(l => take(l.trim())); }
  if (rest.trim()) take(rest.trim());
  if (!text.trim()) throw new Error('The AI sent back nothing.');
  return text;
}

const FACTS = `FACTS (this beats every other rule and style):
- The only facts about this business are the ones in the request.
- NEVER invent reviews, star ratings, names of people, prices, phone numbers, email addresses, street addresses, opening hours, years in business, numbers of customers or jobs, guarantees, qualifications or awards.
- Promises are facts too. Do not say what is included, how fast a job is done, which other areas or customers are covered or who does the work, unless the request says it. General facts about the trade are fine.
- Only list the services in the request.
- If a fact is not given, leave it out. Do not leave a gap, a sample or a note about it.
- No phone or email given: buttons go to the form on the page. No tel: or mailto: link.`;

// Full freedom for the look, strict rules for the facts. The approach is Nick Saraev's, the words are mine:
// https://www.youtube.com/watch?v=h6G9R4UxR6g
function pagePrompt(today) {
  return `You are one of the best web designers and creative developers alive. Build one complete website, in a single HTML file, that people will want to show to their friends.

YOU HAVE COMPLETE CREATIVE FREEDOM. Nobody has chosen a layout, colours, fonts or sections for you. Decide on one strong idea that could only belong to this business, then commit to it everywhere. A page that looks like a template has failed. Three equal cards in a row, numbered services and a plain list of questions are template habits: find a better way.

Work with whatever serves the idea, for example:
- real 3D with three.js, or canvas drawing
- movement tied to scrolling or the pointer. GSAP is there for this, with ScrollTrigger and SplitText: https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js and, in the same folder, ScrollTrigger.min.js and SplitText.min.js. Use it for one or two memorable moments, not for fading in every block
- characterful type and an exceptional colour palette
- small playful things to touch
- things you draw yourself in SVG, CSS, canvas or 3D. This is your main source of pictures.
You can load libraries from https://cdn.jsdelivr.net (pinned to a version you are sure of) and fonts from Google Fonts. Never link to a photo or a file you are not sure exists. Never show an invented photo as if it were the business.

${FACTS}

IT IS STILL A REAL BUSINESS'S WEBSITE:
- Say within seconds what the business does and where, and make the main action obvious.
- It must be easy to read, work on a phone at 390px wide with no sideways sliding, reach both edges of a wide screen, and never put text on top of text.
- Keep all words as real HTML text, still readable if a script or the 3D fails, and calm down for prefers-reduced-motion.
- One contact form with id and name "name", "email" and "message". When it is sent, show on the page: "This is a preview, so your message has not been sent." NEVER say it was sent or received. NEVER use alert().
- Plain British English, the way someone in this trade talks. No marketing filler.

RULES FOR SEARCH ENGINES AND VISITORS (the FACTS come first):
${RULES.map(r => '- ' + r).join('\n')}

Today is ${today}.
Return ONLY the HTML, from <!DOCTYPE html> to </html>. Nothing cut short.`;
}
const reviewPrompt = (n, of, faults, pictures, moving) => `This is improvement round ${n} of ${of}. ${pictures ? `The pictures show your page as it really looks in a browser: first the computer, top to bottom, then the phone.${moving ? ` The last ${moving} show the screen while somebody scrolls from top to bottom, first on the computer, then on the phone. Judge the movement there.` : ''}` : 'There are no pictures this time, so read your code with care.'}

Go over it like a demanding art director:
1. Fix every design problem you can see: spacing, alignment, contrast, awkward line breaks, empty areas, anything unfinished or broken.
2. Find the weakest part of the page and make it as good as the best part.
3. Keep what already works, and keep to the FACTS.
${faults.length ? `\nThe automatic check found these, and they must be gone:\n- ${faults.join('\n- ')}\n` : ''}
Return the COMPLETE improved HTML file and nothing else.`;

// ---- Building one page ----
function readState() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } }
function saveState(x) { fs.mkdirSync(SITES, { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(x)); }
const listClaims = c => c.map(x => `${x.kind}: ${x.value}`).join('; ');
// "problems" stop a page. "claims" are details the request never gave.
function judge(html, request) {
  if (!html) return { html, problems: ['there is no complete HTML page in the answer'], claims: [], failed: [] };
  const checks = checkPage(html), bad = g => checks.filter(c => !c.ok && c.group === g).map(c => c.name);
  // No phone or email in the request means no button to call, so that rule can't count.
  const contact = /@|\d(?:[\s-]?\d){8,}/.test(request);
  return { html, problems: bad('finished'), failed: bad('rules').filter(n => contact || n !== 'One tap to call or email'), claims: findClaims(html, { request }) };
}

async function makePage(s, request, folder, say) {
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const start = [{ role: 'system', content: pagePrompt(today) }, { role: 'user', content: `REQUEST:\n${request}` }];
  let best, last, trouble = '';
  for (let go = 0; go <= s.ROUNDS; go++) {
    say(!go ? 'The AI is designing and writing the page' : last ? `Improvement round ${go} of ${s.ROUNDS}` : 'Trying once more');
    let page;
    try {
      const question = pictures => !last ? start : [...start, { role: 'assistant', content: last.html }, { role: 'user', content: [{ type: 'text', text: reviewPrompt(go, s.ROUNDS, last.faults, pictures.length, pictures.length && last.moving) }, ...pictures.map(p => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${p}` } }))] }];
      let answer;
      try { answer = await ask(s, question(last ? last.pictures : [])); }
      catch (e) { if (!last?.pictures.length || !/image|vision|multimodal/i.test(e.message)) throw e; say('This AI model can\'t look at pictures, so it gets the list of faults only'); answer = await ask(s, question([])); }
      page = judge(takeHtml(answer), request);
    } catch (e) { if (!best) throw e; say(`This round failed, so I keep the page I have: ${e.message}`); break; }
    if (page.problems.length) { trouble = page.problems.join('; '); say(`Not used: ${trouble}`); continue; }
    let seen = { found: [], pieces: [], moments: [] };
    page.looked = false;
    if (s.BROWSER) {
      try { seen = await look(page.html, path.join(folder, 'pictures', `version-${go + 1}`), { pieces: true, browser: s.BROWSER }); page.looked = true; }
      catch (e) { say(`I couldn't take pictures of it: ${e.message}`); }
    }
    Object.assign(page, { version: go + 1, wrong: seen.found, pictures: [...seen.pieces, ...seen.moments], moving: seen.moments.length });
    page.faults = [...page.wrong, ...page.failed.map(x => `this rule is not met: ${x}`), ...(page.claims.length ? [`these details are NOT in the request, so remove them and don't replace them with others: ${listClaims(page.claims).slice(0, 1500)}`] : [])];
    say(`Checked: ${page.wrong.length} things look wrong, ${page.failed.length} rules missed, ${page.claims.length} details not in the request`);
    last = page;
    const score = x => x.claims.length * 10 + x.wrong.length * 3 + x.failed.length;
    if (!best || score(page) <= score(best)) best = page;      // a later version wins when it's at least as clean
  }
  if (!best) throw new Error(`The AI gave no usable page: ${trouble}`);
  return best;
}

const online = s => (s.PUBLISH || 'no').toLowerCase() === 'cloudflare';
function publish(s, id, folder) {
  fs.writeFileSync(path.join(folder, 'wrangler.json'), JSON.stringify({ name: `factory-test-${id}`, compatibility_date: '2026-01-01', workers_dev: true, assets: { directory: './public' } }));
  fs.writeFileSync(path.join(folder, 'public', '_headers'), '/*\n  X-Robots-Tag: noindex\n');      // a test page stays out of search engines
  const env = { ...process.env, CI: 'true', CLOUDFLARE_API_TOKEN: s.CLOUDFLARE_TOKEN || '', ...(s.CLOUDFLARE_ACCOUNT ? { CLOUDFLARE_ACCOUNT_ID: s.CLOUDFLARE_ACCOUNT } : {}) };
  const r = spawnSync('npx --yes wrangler@4 deploy', { cwd: folder, env, encoding: 'utf8', shell: true, timeout: 5 * 60000 });
  const link = `${r.stdout}`.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/i);
  if (r.status || !link) throw new Error(`The page is saved in ${folder}, but Cloudflare didn't take it: ${`${r.stderr || r.stdout || r.error || ''}`.trim().slice(-300)}`);
  return link[0];
}

async function build(s, row, log) {
  const say = t => log(`[${row.id}] ${t}`), request = `${row.Request || ''}`.trim(), name = `${row.Name || 'Website'}`.trim();
  if (request.length < 20) return update(s, row.id, { Status: 'Failed', Notes: 'The request is too short. Say what the business is, where it is and what it does.' });
  await update(s, row.id, { Status: 'Processing', Notes: '' });
  try {
    const started = Date.now(), folder = path.join(SITES, `${row.id}`), page = await makePage(s, `${name}. ${request}`, folder, say);
    fs.mkdirSync(path.join(folder, 'public'), { recursive: true });
    fs.writeFileSync(path.join(folder, 'public', 'index.html'), page.html);
    const link = online(s) ? publish(s, row.id, folder) : '';
    const notes = [page.claims.length ? `CHECK BEFORE USE, not in your request: ${listClaims(page.claims)}.` : 'Nothing stood out as made up. Read every word anyway.',
      page.failed.length ? `Rules it missed: ${page.failed.join('; ')}.` : 'It passed every rule.', !page.looked ? 'It was not looked at in a browser. Check it on a computer and a phone.' : page.wrong.length ? `LOOKS WRONG: ${page.wrong.join('; ')}.` : 'It looks right on a computer and a phone.', `Version ${page.version} of ${s.ROUNDS + 1}. ${Math.max(1, Math.round((Date.now() - started) / 60000))} min.`, `Your draft: sites/${row.id}/public/index.html`].join('\n');
    await update(s, row.id, { Status: 'Done', Link: link, Notes: notes });
    say(`Done. ${link || path.join(folder, 'public', 'index.html')}`);
  } catch (e) {
    await update(s, row.id, { Status: 'Failed', Notes: e.message.slice(0, 1500) }).catch(() => {});
    say(`Failed: ${e.message}`);
    if (e instanceof Stop) throw e;
  }
}

async function round(s, log) {
  for (const row of (await rows(s)).filter(r => status(r) === 'Pending')) {
    const st = readState(), day = new Date().toISOString().slice(0, 10), done = st.day === day ? st.builds : 0;
    if (done >= s.BUILDS_A_DAY) { if (st.told !== day) { log(`${done} builds today, which is the limit in settings.txt. The rest wait until tomorrow.`); saveState({ ...st, told: day }); } return; }
    saveState({ ...st, day, builds: done + 1 });
    await build(s, row, log);
  }
}

async function check(s) {
  const all = await table(s, '?size=1');
  if (all.results[0]) { const missing = ['Name', 'Request', 'Status', 'Link', 'Notes'].filter(f => !(f in all.results[0])); if (missing.length) throw new Stop(`The table needs a column called: ${missing.join(', ')}`); }
  else console.log('The table is empty, so I can only check the column names after you add a request.');
  const r = await fetch(`${s.AI_URL}/key`, { headers: { Authorization: `Bearer ${s.OPENROUTER_KEY}` }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Stop('OpenRouter refused the key. Check OPENROUTER_KEY.');
  const k = (await r.json()).data || {};
  console.log(`Ready. Baserow and OpenRouter both answer. ${k.limit == null ? 'Your OpenRouter key has NO spending limit. Set one first.' : `Your key can spend ${k.limit_remaining} more dollars.`}`);
  console.log(`Model: ${s.MODEL}. Up to ${s.BUILDS_A_DAY} websites a day. ${online(s) ? 'Pages go to a Cloudflare test address.' : 'Pages stay on this computer, in the sites folder.'}`);
  console.log(s.BROWSER ? `The AI will see pictures of its page and improve it ${s.ROUNDS} times, using ${path.basename(s.BROWSER)}.` : 'I found no Chrome, Edge or Chromium, so the AI will not see its page. Install one for better pages.');
}

async function main([command = 'run', ...rest], log = t => console.log(`${new Date().toLocaleTimeString('en-GB')} ${t}`)) {
  const s = settings();
  if (command === 'check') return check(s);
  if (command === 'add') {
    if (rest[1]?.startsWith('@')) { const f = rest[1].slice(1); if (!fs.existsSync(f)) throw new Stop(`There is no file called ${f}`); rest[1] = fs.readFileSync(f, 'utf8').trim(); }
    if (rest.length !== 2 || rest[1].trim().length < 20) throw new Stop('Use: node factory.js add "Business name" "What it does, where, and what the page should show"');
    const row = await table(s, '', 'POST', { Name: rest[0], Request: rest[1], Status: 'Pending' });
    return console.log(`Added as row ${row.id}. Look at it with: node factory.js status ${row.id}`);
  }
  if (command === 'status') {
    if (rest[0] && !/^\d+$/.test(rest[0])) throw new Stop('Use the row number: node factory.js status 12');
    for (const r of rest[0] ? [await table(s, `${rest[0]}/`)] : (await rows(s)).slice(-5)) console.log(`${r.id} | ${r.Name} | ${status(r)}${r.Link ? ' | ' + r.Link : ''}${r.Notes ? '\n' + r.Notes : ''}`);
    return;
  }
  if (command === 'publish') {
    const folder = path.join(SITES, `${rest[0]}`), file = path.join(folder, 'public', 'index.html');
    if (!/^\d+$/.test(rest[0] || '') || !fs.existsSync(file)) throw new Stop('Use the row number of a saved page: node factory.js publish 12');
    if (!s.CLOUDFLARE_TOKEN) throw new Stop('settings.txt is missing: CLOUDFLARE_TOKEN');
    const now = judge(fs.readFileSync(file, 'utf8'), '');
    if (now.problems.length) throw new Stop(`Not put online: ${now.problems.join('; ')}`);
    const link = publish(s, rest[0], folder);
    await update(s, rest[0], { Link: link });
    return console.log(`Online at a test address: ${link}`);
  }
  if (command === 'once') return round(s, log);
  if (command !== 'run') throw new Stop('I know: check, add, status, publish, once. With no word after it, I keep looking for requests.');
  for (const r of (await rows(s)).filter(r => status(r) === 'Processing')) await update(s, r.id, { Status: 'Failed', Notes: 'The factory was stopped during this build. Set it to Pending to try again.' });
  log('Looking for requests every 5 seconds. Stop with Ctrl+C.');
  for (;;) { try { await round(s, log); } catch (e) { if (e instanceof Stop) throw e; log(e.message); await wait(55000); } await wait(5000); }
}
module.exports = { main, settings, judge };
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
