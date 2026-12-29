// The rules of the website factory: 11 design styles, the prompt, and the checks. Works in a browser and in Node.
const STYLES = [
  {"name": "Brutalist ledger", "brief": "raw visible grid, monospace labels plus a heavy grotesk, hard 2px borders, black and off-white with ONE signal colour, square corners, dense tabular blocks"},
  {"name": "Editorial serif", "brief": "oversized serif headlines, magazine-style columns, drop caps, cream paper ground, ink-black text, pull-quotes, restrained single accent"},
  {"name": "Soft organic", "brief": "rounded blob shapes, warm earth tones, hand-drawn style dividers, generous spacing, friendly rounded sans, gentle overlapping layers"},
  {"name": "Swiss modernist", "brief": "strict 12-column grid, one sans typeface, huge numerals as graphic elements, white ground, one red accent, asymmetric layouts, flush-left text"},
  {"name": "Dark luxe", "brief": "near-black ground, thin high-contrast serif, gold hairline rules, wide letter-spacing, slow full-bleed sections, minimal ornament"},
  {"name": "Playful sticker", "brief": "chunky rounded shapes, saturated colours, offset hard shadows, tilted badges and stamps, bouncy headline type, lots of personality"},
  {"name": "Blueprint technical", "brief": "grid-paper line background, monospace labels, annotation callouts with leader lines, numbered specs, single cyan or white ink on deep navy"},
  {"name": "Warm craftsman", "brief": "paper texture, stamped badges, slab serif headings, rust and forest green palette, ledger-style details, handmade feel"},
  {"name": "Colour-block", "brief": "full-bleed alternating colour sections, oversized display type, very little imagery, bold flat shapes, strong contrast between blocks"},
  {"name": "Quiet minimal", "brief": "heavy whitespace, one thin sans, hairline rules, one muted accent, small type with large margins, slow calm rhythm"},
  {"name": "Retro print", "brief": "halftone dots, duotone treatments, condensed display type, offset-print palette, poster-style composition, ticket and label motifs"}
];
const RULES = [
  'The <title> has 50 to 60 characters: business name, service and town.',
  'The meta description has 120 to 155 characters: one clear benefit and what to do next.',
  'Exactly one <h1>, with the service and the place. Headings in order: h1, h2, h3.',
  '<html lang="en-GB">, a viewport meta tag, and Open Graph tags (og:title, og:description, og:type).',
  'Every <img> has alt text that says what it shows.',
  'A tel: or mailto: link near the top of the page.',
  'One main call to action, repeated at least three times down the page.',
  'JSON-LD for a LocalBusiness (or a closer type) with the name, contact and areaServed. Never invent a street address.',
  'A footer with the business name and the area.',
  'No notes to the owner on the page, such as "placeholder", "replace this" or "lorem ipsum".',
  'Never use these words: cutting-edge, seamless, next level, empowering, world-class.'
];
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

// f: {name, what, town, services, hours, contact, action, proof, style}
function buildPrompt(f, today) {
  const style = STYLES.find(s => s.name === f.style) || STYLES[0];
  const fact = (label, v) => clean(v) ? `- ${label}: ${clean(v)}` : `- ${label}: NOT GIVEN. Leave it out of the page.`;
  return [
    'You are a front-end engineer and art director. Build one complete, finished website page for the small business below.',
    '',
    'FACTS (the only facts you may use):',
    fact('Business name', f.name), fact('What it does', f.what), fact('Town or area', f.town), fact('Services', f.services),
    fact('Opening hours', f.hours), fact('Phone or email', f.contact), fact('What the visitor should do', f.action || 'Get in touch'),
    fact('Proof, such as years in business, qualifications or real reviews', f.proof),
    '',
    'DO NOT INVENT. No made-up reviews, customer names, prices, phone numbers, addresses, years, awards, qualifications or numbers. If a fact is not in the list above, write the page without it.',
    '',
    `DESIGN STYLE (follow it closely): ${style.name}: ${style.brief}.`,
    'Plan 6 to 9 sections that suit this trade. Each one has a different layout from the one before. Avoid the usual software-company page with rows of identical cards. Write like someone in this trade talks, in plain British English.',
    '',
    'THE FILE:',
    '- Give me ONLY the HTML, from <!DOCTYPE html> to </html>, in one code block. No explanation.',
    '- One file. CSS and JavaScript inside it. Google Fonts are allowed. No other libraries.',
    '- No photos and no links to image files. Use colour, type, shapes and simple inline SVG.',
    '- It must work well on a phone and have a working mobile menu.',
    '- A contact form with name, email and message. When it is sent, show a line on the page saying the form is not connected yet and to use the phone or email. Never pretend that a message was sent. Never use alert().',
    '- Finish every section. No comments such as "rest of the code here".',
    '',
    'RULES FOR SEARCH ENGINES AND VISITORS:',
    ...RULES.map(r => '- ' + r),
    '',
    `Today is ${today}.`
  ].join('\n');
}

// Takes the HTML out of an AI answer, with or without a code block around it.
function takeHtml(text) {
  const t = String(text || ''), a = t.search(/<!doctype html|<html[\s>]/i), b = t.toLowerCase().lastIndexOf('</html>');
  return a < 0 ? '' : t.slice(a, b < a ? undefined : b + 7).trim();
}
function visibleText(html) {
  return html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')
    .replace(/&pound;/g, '£').replace(/&[lr]dquo;/g, '"').replace(/&[lr]squo;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function attrs(tag) {
  const o = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1].toLowerCase()] = m[2] ?? m[3];
  return o;
}
function checkPage(html) {
  const out = [], add = (group, name, ok, fix) => out.push({ group, name, ok: !!ok, fix });
  const metas = (html.match(/<meta\b[^>]*>/gi) || []).map(attrs);
  const meta = k => { const m = metas.find(x => (x.name || x.property || '').toLowerCase() === k); return m ? m.content || '' : null; };
  const text = visibleText(html);
  const len = s => s.replace(/&[a-z]+;|&#\d+;/gi, 'x').trim().length;

  add('finished', 'The page is complete', /^<!doctype html>/i.test(html.trim()) && /<\/html>\s*$/i.test(html) && html.length > 4000, 'The answer was cut off or is very short. Ask the AI for the whole file again.');
  add('finished', 'It has a form with name, email and message', /<form\b/i.test(html) && ['name', 'email', 'message'].every(k => new RegExp('(id|name)=["\']' + k + '["\']', 'i').test(html)), 'Ask for a contact form with name, email and message.');
  add('finished', 'No pop-up alerts', !/\balert\s*\(/.test(html), 'Ask for the message to show on the page instead of a pop-up.');
  add('finished', 'No unfinished code', !/(\/\/|<!--|\/\*)\s*(rest of|insert|your code|todo)/i.test(html), 'Part of the page was skipped. Ask for every section in full.');

  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '', desc = meta('description') || '';
  add('rules', 'Title is 50 to 60 characters', len(title) >= 50 && len(title) <= 60, `It has ${len(title)}.`);
  add('rules', 'Description is 120 to 155 characters', len(desc) >= 120 && len(desc) <= 155, `It has ${len(desc)}.`);
  add('rules', 'Exactly one main heading', (html.match(/<h1[\s>]/gi) || []).length === 1, 'Ask for exactly one h1.');
  add('rules', 'Language is set to British English', /<html[^>]*lang=["']en-GB["']/i.test(html), 'Ask for lang="en-GB".');
  add('rules', 'Set up for phones', meta('viewport') !== null, 'Ask for the viewport meta tag.');
  add('rules', 'Has a title and text for when it is shared', ['og:title', 'og:description', 'og:type'].every(k => meta(k) !== null), 'Ask for the Open Graph tags.');
  add('rules', 'Every picture has a description', (html.match(/<img\b[^>]*>/gi) || []).every(t => (attrs(t).alt || '').trim()), 'Ask for alt text on every picture.');
  add('rules', 'One tap to call or email', /href=["'](tel:|mailto:)/i.test(html), 'Ask for a tel: or mailto: link.');
  let ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]), ldOk = ld.length > 0;
  for (const b of ld) { try { if (!JSON.stringify(JSON.parse(b)).includes('@type')) ldOk = false; } catch { ldOk = false; } }
  add('rules', 'Business details that search engines can read', ldOk, 'Ask for valid JSON-LD for a local business.');
  add('rules', 'No street address in those details', !ld.some(b => /streetAddress/i.test(b)), 'The AI often invents one. Take it out, or check it is really yours.');
  add('rules', 'No notes to the owner left on the page', !/placeholder|replace (each|with|this)|lorem ipsum/i.test(text), 'Look for "placeholder", "replace this" or "lorem ipsum".');
  add('rules', 'No empty sales words', !/cutting-edge|seamless|next[- ]level|empowering|world-class/i.test(text), 'Ask for plainer words.');
  const cta = [...html.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m => m[2].replace(/<[^>]*>/g, ' ')).filter(t => /book|contact|quote|enquir|call|get in touch|reserve|request|send|order|email|visit/i.test(t));
  add('rules', 'At least 3 buttons or links to act on', cta.length >= 3, `It has ${cta.length}.`);
  add('rules', 'Has a footer', /<footer[\s>]/i.test(html), 'Ask for a footer with the business name and area.');
  return out;
}

// Lists things on the page that the owner did not type in the form. It finds patterns, not lies: a person has to look.
function findClaims(html, f = {}) {
  const text = visibleText(html), mine = clean(Object.values(f).join(' ')).toLowerCase(), digits = mine.replace(/[^\d]/g, '');
  const hits = [], seen = new Set();
  const add = (kind, v) => { v = clean(v); const k = kind + v.toLowerCase(); if (v && !seen.has(k)) { seen.add(k); hits.push({ kind, value: v }); } };
  const all = (re, s = text) => [...s.matchAll(re)].map(m => m[0]);
  const phones = [...all(/(?:\+44\s?\(?0?\)?|\b0)\d(?:[\s-]?\d){8,9}\b/g), ...[...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map(m => m[1])];
  const tail = s => s.replace(/\D/g, '').replace(/^(440|44|0)/, ''), usedPhones = new Set();
  for (const p of phones) { const t = tail(p); if (t && !digits.includes(t) && !usedPhones.has(t)) { usedPhones.add(t); add('Phone number', p); } }
  for (const e of all(/[\w.+-]+@[\w-]+\.[\w.-]*\w/g, text + ' ' + [...html.matchAll(/href=["']mailto:([^"'?]+)/gi)].map(m => m[1]).join(' '))) if (!mine.includes(e.toLowerCase()) && !/example\./i.test(e)) add('Email', e);
  for (const p of all(/£\s?\d[\d,]*(?:\.\d\d)?/g)) if (!mine.replace(/£\s/g, '£').split(/[^£\d.,]+/).map(x => x.replace(/[.,]$/, '')).includes(p.replace(/\s/g, ''))) add('Price', p);
  for (const y of all(/\b(?:since|established|est\.?|founded)(?: in)?\s+(?:19|20)\d\d\b|\b(?:\d+|ten|fifteen|twenty|thirty|forty|fifty)\+?\s+years\b(?: old\b)?/gi)) if (!/^[1-5] years old$/i.test(y) && !mine.includes(y.toLowerCase())) add('Years', y);
  for (const n of all(/\b\d(?:\.\d)?\s?(?:\/|out of)\s?5\b|\b[1-9][\d,]*\+?\s+(?:happy |satisfied )?(?:reviews|customers|clients|projects|jobs)\b|\b\d{1,3}\s?%/gi)) if (!mine.includes(n.toLowerCase())) add('Number', n);
  for (const q of all(/\b(?:accredited|certified|award[- ]winning|gas safe|niceic|checkatrade|which\? trusted|fully insured|iso ?\d{4,5})\b/gi)) if (!mine.includes(q.toLowerCase())) add('Qualification or award', q);
  const quotes = [...html.matchAll(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi)].map(m => visibleText(m[1]));
  if (/testimonial|what (our )?(customers|clients) say|★|five[- ]star|fa-star|star review/i.test(html) || quotes.length) {
    const s = quotes.filter(q => !mine.includes(q.toLowerCase().replace(/[“”"]/g, '').trim()));
    if (s.length) s.forEach(q => add('Review or quote', q.length > 110 ? q.slice(0, 107) + '...' : q)); else if (!quotes.length) add('Review or quote', 'There are stars or customer reviews on the page');
  }
  return hits;
}
if (typeof module !== 'undefined') module.exports = { STYLES, RULES, buildPrompt, takeHtml, visibleText, checkPage, findClaims };
