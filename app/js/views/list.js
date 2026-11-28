// The deal list: the filter rail (search, sort, discount, verdict, category, store), the results header with the
// filters that are on, the top pick and one dense row per deal.
import { checkedShort, esc, host, money, percent } from '../format.js';
import { VERDICTS, VERDICT_ORDER, bestOther, verdictReason } from '../verdict.js';
import { applyQuery, facetCounts, facetValues } from '../filters.js';
import { MIN_STEPS, SORTS, activeCount, blankQuery, toggle } from '../query.js';

/** Render the list view into `el`; `setQuery` is called with a new filter set on every change. */
export function renderList(el, deals, query, setQuery, latest) {
  const hadFocus = document.activeElement?.id === 'search' ? document.activeElement.selectionStart : null;
  const results = applyQuery(deals, query);
  const counts = facetCounts(deals, query);
  el.innerHTML = `
    <div class="finder">
      <aside class="rail" id="rail" aria-label="Search and filters">${railHtml(deals, query, counts)}</aside>
      <section class="results" aria-live="polite">
        ${phoneBarHtml(deals, query, counts)}
        ${resultsHeadHtml(results.length, deals.length, query)}
        ${results.length ? topPicksHtml(results.slice(0, 3), latest) + `<div class="rows">${results.slice(1).map((d, i) => rowHtml(d, latest, i < 2 ? 'row-phone-only' : '')).join('')}</div>` : emptyHtml()}
      </section>
    </div>`;
  wireList(el, query, setQuery);
  if (hadFocus !== null) {
    const box = el.querySelector('#search');
    box.focus();
    box.setSelectionRange(hadFocus, hadFocus);
  }
}

function railHtml(deals, query, counts) {
  const n = activeCount(query);
  return `
    <label class="rail-search"><span class="sr">Search deals</span>
      <input id="search" type="search" placeholder="Search ${deals.length} deals" value="${esc(query.q)}" autocomplete="off"></label>
    <label class="rail-sort">Sort by
      <select id="sort">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${k === query.sort ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    <h4>At least off</h4>
    <div class="seg" role="group" aria-label="Minimum discount">
      ${MIN_STEPS.map((m) => `<button type="button" class="seg-btn" data-min="${m}" aria-pressed="${query.min === m}">${m ? `${m}%+` : 'Any'}<b>${counts.mins.get(m) ?? 0}</b></button>`).join('')}
    </div>
    <h4>Is it really a deal?</h4>
    <ul class="checks">${VERDICT_ORDER.filter((v) => (counts.verdicts.get(v) ?? 0) > 0 || query.verdicts.includes(v)).map((v) => checkHtml('verdict', v, `<span class="verdict ${VERDICTS[v].cls}">${VERDICTS[v].label}</span>`, counts.verdicts.get(v) ?? 0, query.verdicts.includes(v), VERDICTS[v].blurb)).join('')}</ul>
    <h4>Category</h4>
    <div class="chips">${facetValues(deals, 'category').map((c) => chipHtml('cat', c, counts.cats.get(c) ?? 0, query.cats.includes(c))).join('')}</div>
    <h4>Store</h4>
    <ul class="checks checks-2">${facetValues(deals, 'store').map((s) => checkHtml('store', s, esc(s), counts.stores.get(s) ?? 0, query.stores.includes(s))).join('')}</ul>
    ${n ? `<button type="button" class="btn btn-quiet rail-reset" data-reset>Clear ${n} filter${n > 1 ? 's' : ''}</button>` : ''}`;
}

function checkHtml(kind, value, label, count, on, title = '') {
  return `<li><label class="check${count ? '' : ' is-zero'}"${title ? ` title="${esc(title)}"` : ''}>
    <input type="checkbox" data-${kind}="${esc(value)}"${on ? ' checked' : ''}> ${label} <b>${count}</b></label></li>`;
}

function chipHtml(kind, value, count, on) {
  return `<button type="button" class="chip" data-${kind}="${esc(value)}" aria-pressed="${on}">${esc(value)} <b>${count}</b></button>`;
}

/** On a phone the rail folds away: search, a Filters button with its count and the categories as a strip. */
function phoneBarHtml(deals, query, counts) {
  const n = activeCount(query) - (query.q ? 1 : 0);
  return `
    <div class="phonebar">
      <div class="phonebar-row">
        <input id="search-phone" type="search" placeholder="Search deals" value="${esc(query.q)}" aria-label="Search deals">
        <button type="button" class="btn btn-quiet" data-open-rail>Filters${n ? ` · ${n}` : ''}</button>
      </div>
      <div class="strip">${MIN_STEPS.slice(1).map((m) => `<button type="button" class="chip" data-min="${m}" aria-pressed="${query.min === m}">${m}%+</button>`).join('')}${facetValues(deals, 'category').map((c) => chipHtml('cat', c, counts.cats.get(c) ?? 0, query.cats.includes(c))).join('')}</div>
    </div>`;
}

function resultsHeadHtml(shown, total, query) {
  const pills = [
    ...(query.q ? [['q', query.q, `"${query.q}"`]] : []),
    ...(query.min ? [['min', query.min, `${query.min}%+ off`]] : []),
    ...query.verdicts.map((v) => ['verdict', v, VERDICTS[v].label]),
    ...query.cats.map((c) => ['cat', c, c]),
    ...query.stores.map((s) => ['store', s, s]),
  ];
  return `
    <div class="results-head">
      <p><strong>${shown}</strong> of ${total} deals <span class="muted">· sorted by ${SORTS[query.sort].toLowerCase()}</span></p>
      <div class="pills">${pills.map(([k, v, label]) => `<button type="button" class="pill" data-drop="${k}" data-value="${esc(v)}">${esc(label)} <span aria-hidden="true">×</span><span class="sr">remove</span></button>`).join('')}</div>
    </div>`;
}

/**
 * The price meter: a bar as long as the usual price, filled to the sale price, with a tick for every other store's
 * price the source named. Only the deal's own numbers are drawn; there is no price history behind it.
 */
function meterHtml(deal) {
  const pct = (p) => Math.max(2, Math.min(100, (p / deal.was) * 100)).toFixed(1);
  const ticks = (deal.others ?? []).map((o) => `<b style="left:${pct(o.price)}%" title="${esc(o.store)} ${money(o.price)}"></b>`).join('');
  return `<span class="meter" data-v="${deal._verdict}" title="${money(deal.price)} of ${money(deal.was)}"><i style="width:${pct(deal.price)}%"></i>${ticks}</span>`;
}

/** "3 stores · best here by $10" when the source named the product elsewhere, linking to the comparison. */
function compareHtml(deal) {
  const others = deal.others ?? [];
  if (!others.length) return '';
  const other = bestOther(deal);
  const gap = other.price - deal.price;
  const text = gap > 0.005 ? `best here by ${money(gap)}` : gap < -0.005 ? `${money(-gap)} less at ${esc(other.store)}` : 'tied lowest';
  return `<a class="cmp" href="#/deal/${encodeURIComponent(deal.id)}">${others.length + 1} stores · ${text}</a>`;
}

function metaHtml(deal, latest) {
  return `<span class="when">checked ${checkedShort(deal.checked, latest)}</span><span>read at <a href="${esc(deal.sourceUrl)}" target="_blank" rel="noopener" title="${esc(deal.source)}">${esc(host(deal.sourceUrl))}</a></span>${deal.code ? `<span class="code">${esc(deal.code)}</span>` : ''}${compareHtml(deal)}`;
}

/** The first three results as cards: what a shopper should look at first under the current filters and sort. */
function topPicksHtml(top, latest) {
  return `<div class="picks">${top.map((deal, i) => {
    const v = VERDICTS[deal._verdict];
    return `
    <article class="pick" data-v="${deal._verdict}">
      <p class="pick-kicker"><span class="pick-rank">#${i + 1}</span><span class="verdict ${v.cls}">${v.label}</span><span class="score-dot">Score ${deal._score}</span></p>
      <h2><a href="#/deal/${encodeURIComponent(deal.id)}">${esc(deal.product)}</a></h2>
      <p class="pick-why">${esc(verdictReason(deal))}</p>
      <p class="pick-price"><strong>${money(deal.price)}</strong> <span class="was">${money(deal.was)}</span> <span class="off-tag">−${percent(deal._off)}</span></p>
      ${meterHtml(deal)}
      <p class="meta"><span class="store-tag">${esc(deal.store)}</span><span class="when">checked ${checkedShort(deal.checked, latest)}</span>${deal.code ? `<span class="code">${esc(deal.code)}</span>` : ''}</p>
      <p class="meta">read at ${esc(host(deal.sourceUrl))}${compareHtml(deal)}</p>
      <a class="btn btn-hot btn-wide" href="${esc(deal.url)}" target="_blank" rel="noopener">Shop at ${esc(deal.store)} ↗</a>
    </article>`;
  }).join('')}</div>`;
}

/** One deal as a dense row; `extra` marks the rows that repeat the top picks, shown only where the picks fold away. */
function rowHtml(deal, latest, extra = '') {
  const v = VERDICTS[deal._verdict];
  return `
    <article class="row ${extra}" data-v="${deal._verdict}">
      <div class="row-tags"><span class="store-tag">${esc(deal.store)}</span><span class="verdict ${v.cls}">${v.label}</span></div>
      <div class="row-main">
        <h3><a href="#/deal/${encodeURIComponent(deal.id)}">${esc(deal.product)}</a></h3>
        <p class="row-why">${esc(verdictReason(deal))}</p>
        <p class="meta">${metaHtml(deal, latest)}</p>
      </div>
      <div class="row-price"><span class="was">${money(deal.was)}</span><strong>${money(deal.price)}</strong>${meterHtml(deal)}</div>
      <div class="row-off"><span class="off">−${percent(deal._off)}</span><span class="muted">save ${money(deal._saved)}</span></div>
      <div class="row-act"><a class="btn btn-hot" href="${esc(deal.url)}" target="_blank" rel="noopener">Go to store ↗</a><span class="score-dot">Score ${deal._score}</span></div>
    </article>`;
}

function emptyHtml() {
  return `<div class="empty"><p><strong>No deal passes all of these filters.</strong></p><p>Take one off above, or <button type="button" class="linklike" data-reset>clear them all</button>.</p></div>`;
}

/** One delegated listener per kind of control. */
function wireList(el, query, setQuery) {
  const next = (patch) => setQuery({ ...query, ...patch });
  const onSearch = (e) => next({ q: e.target.value });
  el.querySelector('#search').addEventListener('input', onSearch);
  el.querySelector('#search-phone').addEventListener('input', onSearch);
  el.querySelector('#sort').addEventListener('change', (e) => next({ sort: e.target.value }));
  el.querySelector('.finder').addEventListener('click', (e) => {
    const t = e.target.closest('button, input');
    if (!t) return;
    if (t.dataset.min !== undefined) next({ min: Number(t.dataset.min) === query.min ? 0 : Number(t.dataset.min) });
    else if (t.dataset.cat !== undefined) next({ cats: toggle(query.cats, t.dataset.cat) });
    else if (t.dataset.store !== undefined) next({ stores: toggle(query.stores, t.dataset.store) });
    else if (t.dataset.verdict !== undefined) next({ verdicts: toggle(query.verdicts, t.dataset.verdict) });
    else if (t.dataset.reset !== undefined) setQuery({ ...blankQuery(), sort: query.sort });
    else if (t.dataset.openRail !== undefined) el.querySelector('#rail').classList.toggle('is-open');
    else if (t.dataset.drop !== undefined) dropFilter(query, t.dataset.drop, t.dataset.value, setQuery);
  });
}

function dropFilter(query, kind, value, setQuery) {
  const q = { ...query };
  if (kind === 'q') q.q = '';
  else if (kind === 'min') q.min = 0;
  else if (kind === 'verdict') q.verdicts = query.verdicts.filter((v) => v !== value);
  else if (kind === 'cat') q.cats = query.cats.filter((v) => v !== value);
  else if (kind === 'store') q.stores = query.stores.filter((v) => v !== value);
  setQuery(q);
}
