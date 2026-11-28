// Turns the agent's research files (JSON arrays of deals as read from stores and deal sources) into the site's data
// module, app/js/data/deals.js, one deal per line. It checks every row and refuses rather than repairs: a row with a
// missing field, a sale price not under the usual price, a non-https link or a check time outside Nov 26-30 2026 is
// left out and printed. Duplicate product+store pairs keep the most recent check.
//   node tools/build-data.mjs research/deals-A.json research/deals-B.json ...
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';

const CATEGORIES = new Set(['TVs', 'Audio', 'Laptops', 'Tablets & phones', 'Gaming', 'Smart home', 'Vacuums', 'Kitchen', 'Home', 'Tools',
  'Toys & LEGO', 'Beauty', 'Fashion', 'Outdoor & fitness', 'Wearables', 'Computer gear']);
const OPENED = Date.parse('2026-11-26T00:00:00Z');
const UNTIL = Date.parse('2026-11-30T23:59:59Z');

const https = (u) => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u);
const num = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;

function slug(text) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

function normalizeTime(t) {
  // "2026-11-28T16:40Z" or with seconds; stored as "2026-11-28T16:40Z".
  const ms = Date.parse(String(t).replace(/Z?$/, 'Z').replace('ZZ', 'Z'));
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 16) + 'Z';
}

/**
 * Keep the source's own words about how good a price is ("lowest price ever", "30-day low"); drop a note that only
 * restates the cut ("31% off") or describes the page, since the site already shows the cut from the two prices.
 */
function sourceClaim(text) {
  const t = String(text || '').trim().replace(/^["']|["']$/g, '');
  if (!t || /^page card shows/i.test(t) || /^\$?\d+(\.\d+)?%?\s*(off|discount)\.?$/i.test(t) || /^save \$?\d/i.test(t)) return '';
  // Only words about the price itself count as evidence; "editor's pick" or a product review does not.
  if (!/low|lowest|price|record|cheap|ever|since|history|all-time|match|month|year|prime day|last black friday/i.test(t)) return '';
  return t.length > 110 ? `${t.slice(0, 107).replace(/\s+\S*$/, '')}…` : t;
}

function check(row) {
  const problems = [];
  for (const k of ['product', 'brand', 'category', 'store', 'source']) if (!row[k] || typeof row[k] !== 'string') problems.push(`no ${k}`);
  if (!CATEGORIES.has(row.category)) problems.push(`category "${row.category}"`);
  if (!num(row.price) || !num(row.was)) problems.push('price/was not numbers');
  else if (row.price >= row.was) problems.push(`price ${row.price} not under was ${row.was}`);
  if (!https(row.url)) problems.push('store url');
  else if (/[?&](k|q|searchTerm|st)=|\/s\?|\/search\b/i.test(row.url)) problems.push('store url is a search page, not the product');
  if (/approximate|~\$/i.test(`${row.evidence} ${row.code}`) || /gagadget\.com/i.test(row.source_url)) problems.push('source gives only approximate prices');
  if (!https(row.source_url)) problems.push('source url');
  const t = normalizeTime(row.checked_utc);
  if (!t || Date.parse(t) < OPENED || Date.parse(t) > UNTIL) problems.push(`checked_utc "${row.checked_utc}"`);
  return problems;
}

const files = process.argv.slice(2);
const kept = new Map();
let refused = 0;

// Store-page reads (research/store-checks.json) win over a roundup's price for the same link, and its drop list
// leaves out links that could not be shown to open the product.
const storeChecks = JSON.parse(readFileSync(new URL('../research/store-checks.json', import.meta.url), 'utf8'));
const storeReads = new Map(storeChecks.reads.map((r) => [r.url, r]));

/** Apply a store-page read to a research row; a changed price voids the roundup's claims, which were about its price. */
function withStoreRead(row) {
  const read = storeReads.get(row.url);
  if (!read) return row;
  const moved = read.price !== row.price || read.was !== row.was;
  return {
    ...row,
    price: read.price,
    was: read.was,
    was_label: 'was',
    source: read.source,
    source_url: row.url,
    checked_utc: read.checked_utc,
    evidence: moved ? '' : row.evidence,
    low_claim: moved ? 'none' : row.low_claim,
    other_stores: moved ? [] : row.other_stores,
  };
}
for (const file of files) {
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  // A price cannot have been read after the file that records it was written: clamp any later stated time to that.
  const writtenAt = new Date(statSync(file).mtimeMs).toISOString().slice(0, 16) + 'Z';
  for (const row of rows) if (normalizeTime(row.checked_utc) > writtenAt) row.checked_utc = writtenAt;
  for (const raw of rows) {
    const dropped = storeChecks.drop.find((d) => String(raw.url).includes(d.match));
    if (dropped) {
      refused++;
      console.log(`dropped: ${raw.product} @ ${raw.store}: ${dropped.why}`);
      continue;
    }
    const row = withStoreRead(raw);
    const problems = check(row);
    if (problems.length) {
      refused++;
      console.log(`refused (${file}): ${row.product ?? '?'} @ ${row.store ?? '?'}: ${problems.join('; ')}`);
      continue;
    }
    const deal = {
      id: '',
      // A source that drops the brand ("Essential Pan Tilt") gets it back in front, so a shopper can find the item.
      product: row.product.toLowerCase().includes(row.brand.trim().toLowerCase()) ? row.product.trim() : `${row.brand.trim()} ${row.product.trim()}`,
      brand: row.brand.trim(),
      category: row.category,
      store: row.store.trim(),
      url: row.url,
      price: row.price,
      was: row.was,
      wasLabel: (row.was_label || 'regular price').toLowerCase(),
      code: row.code || null,
      source: row.source.trim(),
      sourceUrl: row.source_url,
      checked: normalizeTime(row.checked_utc),
      evidence: sourceClaim(row.evidence),
      lowClaim: ['new_low', 'matches_low'].includes(row.low_claim) ? row.low_claim : 'none',
      others: (row.other_stores || []).filter((o) => o && o.store && num(o.price) && o.store !== row.store).map((o) => ({ store: o.store, price: o.price })),
    };
    const key = `${slug(deal.product)}|${deal.store.toLowerCase()}`;
    const prev = kept.get(key);
    if (!prev || prev.checked < deal.checked) kept.set(key, deal);
  }
}

const ids = new Set();
const deals = [...kept.values()].map((d) => {
  let id = slug(`${d.product}-${d.store}`);
  for (let i = 2; ids.has(id); i++) id = `${slug(`${d.product}-${d.store}`)}-${i}`;
  ids.add(id);
  return { ...d, id };
});

mkdirSync(new URL('../app/js/data/', import.meta.url), { recursive: true });
const lines = deals.map((d) => `  ${JSON.stringify(d)},`);
writeFileSync(new URL('../app/js/data/deals.js', import.meta.url),
  `// Lowball's deals: each read by its agent at the store or a deals source naming the store, with when and where.\n` +
  `// Written by tools/build-data.mjs from the research files; do not edit by hand.\n` +
  `export const deals = [\n${lines.join('\n')}\n];\n`);
const stores = new Set(deals.map((d) => d.store));
const cats = new Set(deals.map((d) => d.category));
console.log(`wrote ${deals.length} deals (${refused} refused), ${stores.size} stores, ${cats.size} categories`);
