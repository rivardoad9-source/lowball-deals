// The address bar is the state: #/ lists deals, #/?q=tv&cat=TVs&store=Best+Buy&min=40&v=low&sort=off filters them,
// #/deal/<id> opens one deal and #/how explains the checks. Filters live in the hash so every view can be linked.

export const SORTS = {
  score: 'Lowball score',
  off: 'Biggest % off',
  saved: 'Most $ saved',
  price: 'Lowest price',
  fresh: 'Checked most recently',
};

export const MIN_STEPS = [0, 20, 30, 40, 50];

/** An empty filter set. */
export function blankQuery() {
  return { q: '', cats: [], stores: [], verdicts: [], min: 0, sort: 'score' };
}

/** Read the route and the filters from a hash such as "#/?cat=TVs&min=40". */
export function parseHash(hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, search = ''] = raw.split('?');
  const params = new URLSearchParams(search);
  const query = blankQuery();
  query.q = params.get('q') ?? '';
  query.cats = params.getAll('cat');
  query.stores = params.getAll('store');
  query.verdicts = params.getAll('v');
  const min = Number(params.get('min'));
  query.min = MIN_STEPS.includes(min) ? min : 0;
  const sort = params.get('sort');
  query.sort = sort && sort in SORTS ? sort : 'score';
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'deal' && parts[1]) return { view: 'deal', id: decodeURIComponent(parts[1]), query };
  if (parts[0] === 'how') return { view: 'how', query };
  return { view: 'list', query };
}

/** The list hash for a filter set, leaving out what is at its default. */
export function listHash(query) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  for (const c of query.cats) params.append('cat', c);
  for (const s of query.stores) params.append('store', s);
  for (const v of query.verdicts) params.append('v', v);
  if (query.min) params.set('min', String(query.min));
  if (query.sort !== 'score') params.set('sort', query.sort);
  const search = params.toString();
  return search ? `#/?${search}` : '#/';
}

/** How many filters are on (the search text counts as one). */
export function activeCount(query) {
  return (query.q ? 1 : 0) + query.cats.length + query.stores.length + query.verdicts.length + (query.min ? 1 : 0);
}

/** Add a value to a list filter, or take it out when it is already there. */
export function toggle(list, value) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
