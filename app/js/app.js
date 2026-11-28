// Lowball's entry point: loads the deal data, fills the masthead numbers and routes the hash to a view. The deal data
// and the deal and method views come in by import(), so the first paint needs only the shell and the list code.
import { prepare } from './filters.js';
import { parseHash, listHash } from './query.js';
import { renderList } from './views/list.js';
import { checkedShort } from './format.js';

const { deals: rawDeals } = await import('./data/deals.js');
const deals = prepare(rawDeals);
const latest = deals.reduce((a, d) => (d.checked > a ? d.checked : a), '');
const app = document.getElementById('app');

/** The masthead strip: how many deals, stores, new lows and padded "was" prices, and the latest check. */
function fillStats() {
  const stores = new Set(deals.map((d) => d.store)).size;
  const lows = deals.filter((d) => d._verdict === 'low' || d._verdict === 'match').length;
  const padded = deals.filter((d) => d._verdict === 'padded').length;
  const cells = [
    ['Deals', deals.length],
    ['Stores', stores],
    ['At a low', lows],
    ['Padded was', padded],
    ['Last checked', checkedShort(latest, latest)],
  ];
  document.getElementById('stats').innerHTML = cells
    .map(([k, v], i) => `<div><dt>${k}</dt><dd${i === 2 ? ' class="hot"' : ''}>${v}</dd></div>`)
    .join('');
}

/** Sources by how many deals were read there, for the method page. */
function sourceTally() {
  const tally = new Map();
  for (const d of deals) tally.set(d.source, (tally.get(d.source) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1]);
}

function setQuery(query) {
  history.replaceState(null, '', listHash(query));
  renderList(app, deals, query, setQuery, latest);
}

async function route() {
  const r = parseHash(location.hash);
  for (const a of document.querySelectorAll('.topnav a')) {
    a.toggleAttribute('aria-current', (a.getAttribute('href') === '#/how') === (r.view === 'how'));
    if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'page');
  }
  if (r.view === 'deal') {
    const { renderDetail } = await import('./views/detail.js');
    renderDetail(app, deals, r.id);
  } else if (r.view === 'how') {
    const { renderHow } = await import('./views/how.js');
    renderHow(app, deals, sourceTally());
  } else renderList(app, deals, r.query, setQuery, latest);
}

fillStats();
window.addEventListener('hashchange', route);
route();
