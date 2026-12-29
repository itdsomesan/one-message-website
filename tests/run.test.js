// Runs factory.js from start to finish against a pretend Baserow and a pretend AI. No accounts, no cost.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const { spawn } = require('node:child_process');
const script = path.join(__dirname, '..', 'factory.js');
const garage = fs.readFileSync(path.join(__dirname, '..', 'docs', 'example', 'index.html'), 'utf8');
const request = 'A garage in Markfield. MOT, servicing, tyres and brakes. Phone 01632 960 133.';
const invented = garage.replace(/<\/body>/, '<p>Only £999, call us</p></body>');
const plan = JSON.stringify({ brandName: 'Hillside', sections: [1, 2, 3, 4, 5].map(n => ({ name: `S${n}`, headline: 'x', text: 'y', layout: 'z' })) });

async function setup(t, { rows = [], pages = [garage], plans = [plan], settings = {} } = {}) {
  const seen = { asks: [], updates: [] };
  const server = http.createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const url = new URL(req.url, 'http://x'), send = (code, d) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)); };
    if (url.pathname.startsWith('/ai/')) {
      if (req.headers.authorization !== 'Bearer ai-key') return send(401, {});
      if (url.pathname === '/ai/key') return send(200, { data: { limit: 5, limit_remaining: 4 } });
      const ask = JSON.parse(body); seen.asks.push(ask);
      const list = ask.response_format ? plans : pages, answer = list.length > 1 ? list.shift() : list[0];
      if (typeof answer === 'number') return send(answer, { error: 'no' });
      const bytes = Buffer.from(': a comment\n\n' + (answer.match(/[\s\S]{1,900}/g) || []).map(c => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`).join('') + 'data: [DONE]\n\n');
      for (let i = 0; i < bytes.length; i += 1001) res.write(bytes.subarray(i, i + 1001));   // cut in odd places, like the real thing
      return res.end();
    }
    if (req.headers.authorization !== 'Token table-key') return send(401, {});
    const id = Number(url.pathname.match(/\/table\/7\/(\d*)/)?.[1]);
    if (req.method === 'POST') { const row = { id: rows.length + 1, Link: '', Notes: '', ...JSON.parse(body) }; rows.push(row); return send(200, row); }
    const row = rows.find(r => r.id === id);
    if (id && !row) return send(404, {});
    if (req.method === 'PATCH') { const f = JSON.parse(body); seen.updates.push(f); Object.assign(row, f, f.Status ? { Status: { id: 1, value: f.Status } } : {}); return send(200, row); }
    if (id) return send(200, row);
    const page = Number(url.searchParams.get('page') || 1), size = Math.min(2, Number(url.searchParams.get('size')));   // two rows a page
    send(200, { results: rows.slice((page - 1) * size, page * size), next: rows.length > page * size ? 'more' : null });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-')), base = `http://127.0.0.1:${server.address().port}`;
  const s = { BASEROW_URL: base, BASEROW_TOKEN: 'table-key', BASEROW_TABLE: 7, OPENROUTER_KEY: 'ai-key', AI_URL: base + '/ai', PUBLISH: 'no', ...settings };
  fs.writeFileSync(path.join(home, 'settings.txt'), Object.entries(s).map(([k, v]) => `${k}=${v}`).join('\r\n'));
  t.after(() => { server.closeAllConnections(); server.close(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 }); });
  const start = (...args) => spawn(process.execPath, [script, ...args], { env: { ...process.env, FACTORY_HOME: home } });
  const run = (...args) => new Promise(done => { const p = start(...args); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => done({ code, out })); });
  return { rows, seen, home, run, start, site: id => path.join(home, 'sites', `${id}`, 'public', 'index.html') };
}
const row = (id, extra = {}) => ({ id, Name: 'Hillside Motors', Request: request, Status: { id: 1, value: 'Pending' }, Link: '', Notes: '', ...extra });

test('add, build and status: a request becomes a saved page', async t => {
  const f = await setup(t);
  assert.match((await f.run('add', 'Hillside Motors', request)).out, /Added as row 1/);
  const r = await f.run('once');
  assert.equal(r.code, 0, r.out);
  assert.equal(f.rows[0].Status.value, 'Done', f.rows[0].Notes);
  assert.equal(fs.readFileSync(f.site(1), 'utf8'), garage.slice(garage.search(/<!doctype/i)).trim());
  assert.match((await f.run('status', '1')).out, /1 \| Hillside Motors \| Done/);
  assert.ok(f.seen.asks.every(a => a.messages[0].content.includes('NEVER invent reviews')));
});
test('a long request can come from a file, and a draft is only put online with a Cloudflare token', async t => {
  const f = await setup(t), file = path.join(f.home, 'request.txt');
  fs.writeFileSync(file, request + '\nSays "hello" & $(more)\n');
  assert.match((await f.run('add', 'Hillside Motors', '@' + file)).out, /Added as row 1/);
  assert.equal(f.rows[0].Request, request + '\nSays "hello" & $(more)');
  assert.match((await f.run('add', 'x', '@nothing.txt')).out, /There is no file/);
  await f.run('once');
  assert.match(f.rows[0].Notes, /Your draft: sites\/1\/public\/index.html/);
  assert.match((await f.run('publish', '1')).out, /missing: CLOUDFLARE_TOKEN/);
  assert.match((await f.run('publish', '../1')).out, /Use the row number/);
});
test('made-up details go back once, then the owner is warned', async t => {
  const f = await setup(t, { rows: [row(1)], pages: [invented, garage] });
  await f.run('once');
  assert.equal(f.seen.asks.length, 3);
  assert.match(f.seen.asks[2].messages.at(-1).content, /NOT in the request[\s\S]*£999/);
  assert.match(f.rows[0].Notes, /CHECK BEFORE USE[\s\S]*Review or quote/);
  assert.doesNotMatch(f.rows[0].Notes, /£999/);          // it kept the better of the two pages
});
test('a page cut off twice never gets saved', async t => {
  const f = await setup(t, { rows: [row(1)], pages: [garage.slice(0, 9000)] });
  await f.run('once');
  assert.equal(f.rows[0].Status.value, 'Failed');
  assert.ok(!fs.existsSync(f.site(1)));
});
test('if the second try breaks, the first good page is kept', async t => {
  const f = await setup(t, { rows: [row(1)], pages: [garage, 500] });
  await f.run('once');
  assert.equal(f.rows[0].Status.value, 'Done');
  assert.ok(fs.existsSync(f.site(1)));
});
test('no credit left stops the factory and says so', async t => {
  const f = await setup(t, { rows: [row(1), row(2)], plans: [402] });
  const r = await f.run('once');
  assert.equal(r.code, 1);
  assert.match(f.rows[0].Notes, /no credit/);
  assert.equal(f.rows[1].Status.value, 'Pending');
});
test('it finds rows past the first page, leaves finished ones alone, and stops at the daily limit', async t => {
  const f = await setup(t, { rows: [row(1, { Status: { value: 'Done' } }), row(2, { Status: null }), row(3), row(4), row(5)], settings: { BUILDS_A_DAY: 2 } });
  const r = await f.run('once');
  assert.deepEqual(f.rows.map(x => x.Status?.value), ['Done', undefined, 'Done', 'Done', 'Pending']);
  assert.match(r.out, /the limit in settings.txt/);
});
test('a request that is too short costs nothing', async t => {
  const f = await setup(t, { rows: [row(1, { Request: 'a garage' })] });
  await f.run('once');
  assert.equal(f.rows[0].Status.value, 'Failed');
  assert.equal(f.seen.asks.length, 0);
});
test('check says what is wrong in plain words', async t => {
  assert.match((await (await setup(t, { rows: [row(1)] })).run('check')).out, /Ready[\s\S]*4 more dollars/);
  assert.match((await (await setup(t, { settings: { BASEROW_TOKEN: 'wrong' } })).run('check')).out, /Baserow refused the token/);
  assert.match((await (await setup(t, { settings: { OPENROUTER_KEY: 'wrong' } })).run('check')).out, /OpenRouter refused the key/);
  assert.match((await (await setup(t, { rows: [{ id: 1, Name: 'x' }] })).run('check')).out, /needs a column called: Request, Status, Link, Notes/);
  const f = await setup(t); fs.rmSync(path.join(f.home, 'settings.txt'));
  assert.match((await f.run('check')).out, /Copy settings.example.txt/);
});
test('left running, it picks up new requests and clears a build that was cut short', async t => {
  const f = await setup(t, { rows: [row(1, { Status: { value: 'Processing' } })] });
  const p = f.start();
  t.after(() => p.kill());
  const until = async ok => { for (let i = 0; i < 150 && !ok(); i++) await new Promise(r => setTimeout(r, 100)); assert.ok(ok()); };
  await until(() => f.rows[0].Status.value === 'Failed');
  f.rows.push(row(2));
  await until(() => f.rows[1].Status.value === 'Done');
});
