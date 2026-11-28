// Search, filters, facet counts and sorting over the deal list.
import { discount, saving, score, verdictKey } from './verdict.js';

/** Words of a search, lower-cased; every word must match somewhere in the deal. */
function terms(q) {
  return q.toLowerCase().split(/\s+/).filter(Boolean);
}

function haystack(deal) {
  return `${deal.product} ${deal.brand} ${deal.store} ${deal.category} ${deal.code ?? ''}`.toLowerCase();
}

/** Does a deal pass every filter of `query`? `skip` leaves one facet out, for that facet's own counts. */
function passes(deal, query, words, skip) {
  if (words.length && !words.every((w) => deal._text.includes(w))) return false;
  if (skip !== 'cat' && query.cats.length && !query.cats.includes(deal.category)) return false;
  if (skip !== 'store' && query.stores.length && !query.stores.includes(deal.store)) return false;
  if (skip !== 'verdict' && query.verdicts.length && !query.verdicts.includes(deal._verdict)) return false;
  if (skip !== 'min' && query.min && deal._off * 100 < query.min - 0.0001) return false;
  return true;
}

const SORTERS = {
  score: (a, b) => b._score - a._score || b._off - a._off,
  off: (a, b) => b._off - a._off,
  saved: (a, b) => b._saved - a._saved,
  price: (a, b) => a.price - b.price,
  fresh: (a, b) => b.checked.localeCompare(a.checked),
};

/** Attach the derived numbers once, so filtering and sorting stay cheap on every keystroke. */
export function prepare(deals) {
  return deals.map((d) => ({
    ...d,
    _off: discount(d),
    _saved: saving(d),
    _score: score(d),
    _verdict: verdictKey(d),
    _text: haystack(d),
  }));
}

/** The deals that pass `query`, in its sort order. */
export function applyQuery(deals, query) {
  const words = terms(query.q);
  return deals.filter((d) => passes(d, query, words)).sort(SORTERS[query.sort] ?? SORTERS.score);
}

/** Counts for each facet value, each facet counted with every other filter applied (so counts say what a click gives). */
export function facetCounts(deals, query) {
  const words = terms(query.q);
  const count = (skip, key) => {
    const out = new Map();
    for (const d of deals) if (passes(d, query, words, skip)) out.set(key(d), (out.get(key(d)) ?? 0) + 1);
    return out;
  };
  const minCounts = new Map();
  for (const d of deals) {
    if (!passes(d, query, words, 'min')) continue;
    for (const step of [0, 20, 30, 40, 50]) if (d._off * 100 >= step - 0.0001) minCounts.set(step, (minCounts.get(step) ?? 0) + 1);
  }
  return {
    cats: count('cat', (d) => d.category),
    stores: count('store', (d) => d.store),
    verdicts: count('verdict', (d) => d._verdict),
    mins: minCounts,
  };
}

/** Every value a facet can take, most common first, so the filter lists stay stable as counts change. */
export function facetValues(deals, key) {
  const totals = new Map();
  for (const d of deals) totals.set(d[key], (totals.get(d[key]) ?? 0) + 1);
  return [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([v]) => v);
}

/** The same product at other stores the sources named, cheapest first, this deal's store included. */
export function storeLadder(deal) {
  const rows = [{ store: deal.store, price: deal.price, url: deal.url, here: true }, ...(deal.others ?? []).map((o) => ({ ...o, here: false }))];
  return rows.sort((a, b) => a.price - b.price);
}
