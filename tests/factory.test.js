const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const F = require('../rules.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const garage = read('docs/example/index.html');
const facts = { name: 'Fern & Thistle', what: 'Flower shop', town: 'Oakham', services: 'Bouquets from £25', hours: '', contact: '01632 960 142', action: 'Order by phone', proof: 'Gas Safe' };
const ok = (html, name) => F.checkPage(html).find(c => c.name === name).ok;

test('it finds the page inside an AI answer', () => {
  assert.equal(F.takeHtml('Here you go:\n```html\n<!DOCTYPE html><html><p>Hi</p></html>\n```\nEnjoy!'), '<!DOCTYPE html><html><p>Hi</p></html>');
  assert.equal(F.takeHtml('Sorry, I cannot do that.'), '');
});
test('the garage page passes all 18 checks', () => {
  const c = F.checkPage(garage);
  assert.equal(c.length, 18);
  assert.deepEqual(c.filter(x => !x.ok), []);
});
test('each kind of damage is caught', () => {
  const cases = [
    ['The page is complete', h => h.slice(0, -400)], ['Exactly one main heading', h => h.replace('</body>', '<h1>Two</h1></body>')],
    ['Language is set to British English', h => h.replace('en-GB', 'en')], ['No pop-up alerts', h => h.replace('</body>', '<script>alert("hi")</script></body>')],
    ['Every picture has a description', h => h.replace('</body>', '<img src="a.jpg"></body>')], ['One tap to call or email', h => h.replace(/tel:|mailto:/g, 'x:')],
    ['No empty sales words', h => h.replace('</body>', '<p>A seamless experience</p></body>')], ['No notes to the owner left on the page', h => h.replace('</body>', '<p>Lorem ipsum</p></body>')],
    ['No street address in those details', h => h.replace('"telephone"', '"streetAddress":"1 High St","telephone"')], ['Has a footer', h => h.replace(/<footer/g, '<div')],
    ['Title is 50 to 60 characters', h => h.replace(/<title>[^<]*/, '<title>Garage')], ['Business details that search engines can read', h => h.replace('application/ld+json">', 'application/ld+json">{')]
  ];
  for (const [name, damage] of cases) { assert.ok(ok(garage, name), name + ' before'); assert.ok(!ok(damage(garage), name), name + ' after'); }
});
test('it finds what the AI invented on the garage page', () => {
  const c = F.findClaims(garage, { name: 'Hillside Motors', town: 'Markfield' });
  assert.equal(c.filter(x => x.kind === 'Review or quote').length, 3);
  assert.deepEqual(c.filter(x => x.kind === 'Price').map(x => x.value).sort(), ['£119', '£189', '£54.85']);
  assert.equal(c.filter(x => x.kind === 'Phone number').length, 1);
});
test("it doesn't question facts the owner gave", () => {
  const page = '<a href="tel:+441632960142">01632 960142</a> Bouquets from £25. Gas Safe.';
  assert.deepEqual(F.findClaims(page, facts), []);
  assert.deepEqual(F.findClaims(page.replace('£25', '£2'), facts).map(x => x.value), ['£2']);
});
test('a car being 3 years old is not a made-up fact, a business of 15 years is', () => {
  assert.deepEqual(F.findClaims('<p>A car needs its first MOT when it is 3 years old.</p>', facts), []);
  assert.equal(F.findClaims('<p>15 years in Markfield. Our garage is 20 years old.</p>', facts).length, 2);
});
test('no private details in the public files', () => {
  const all = ['README.md', 'docs/index.html', 'rules.js', 'factory.js', 'look.js', 'settings.example.txt', 'agent/SKILL.md', 'docs/example/index.html', 'docs/florist/index.html', 'docs/groomer/index.html'].map(read).join('\n');
  assert.doesNotMatch(all, /01530|1530 ?249|192\.168|\/mnt\/|baserow\.\w+\.uk|sk-or-/i);
});
test('every link and picture on the pages exists', () => {
  const root = path.join(__dirname, '..');
  const has = (from, l) => /^(https?:|#|mailto:)/.test(l) || fs.existsSync(path.join(root, from, l.split('#')[0]));
  for (const [, l] of read('docs/index.html').matchAll(/(?:src|href|poster)="([^"]+)"/g)) assert.ok(has('docs', l), l);
  for (const [, l] of read('README.md').matchAll(/\]\(([^)\s]+)\)/g)) assert.ok(has('.', l), l);
});
test('the page says the same numbers as the rules', () => {
  const page = read('docs/index.html');
  assert.equal(F.checkPage(garage).filter(c => c.group === 'rules').length, 14);
  assert.ok(page.includes('14 rules'));
});
test('the same button three times is enough, whatever it says', () => {
  const page = n => '<a href="#f">Ask for flowers</a>'.repeat(n), name = 'At least 3 buttons or links to act on';
  assert.ok(ok(page(3), name)); assert.ok(!ok(page(2), name));
});
test('the florist page is finished, follows the rules and has nothing made up that the finder knows', () => {
  const florist = read('docs/florist/index.html'), request = 'Thistle & Twine, a small independent florist in Ashby-de-la-Zouch. Bouquets, weddings, funerals and weekly flowers.';
  assert.deepEqual(F.checkPage(florist).filter(c => !c.ok).map(c => c.name), ['One tap to call or email']);      // the request gives no phone or email
  assert.deepEqual(F.findClaims(florist, { request }), []);
});
