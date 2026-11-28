// One deal: the price box, the verdict and its evidence, the same product at other stores, where and when the price
// was read, what to do before buying, and a few more deals from the same category.
import { checkedAt, esc, host, money, percent } from '../format.js';
import { VERDICTS, verdictReason } from '../verdict.js';
import { storeLadder } from '../filters.js';

export function renderDetail(el, deals, id) {
  const deal = deals.find((d) => d.id === id);
  if (!deal) {
    el.innerHTML = `<div class="empty"><p><strong>That deal is not on Lowball.</strong></p><p><a href="#/">Back to every deal</a></p></div>`;
    return;
  }
  const v = VERDICTS[deal._verdict];
  const ladder = storeLadder(deal);
  const related = deals.filter((d) => d.category === deal.category && d.id !== deal.id).sort((a, b) => b._score - a._score).slice(0, 4);
  el.innerHTML = `
    <p class="crumbs"><a href="#/">All deals</a> › <a href="#/?cat=${encodeURIComponent(deal.category)}">${esc(deal.category)}</a> › ${esc(deal.brand)}</p>
    <div class="detail">
      <section class="detail-main">
        <p class="detail-tags"><span class="store-tag">${esc(deal.store)}</span><span class="verdict ${v.cls}">${v.label}</span><span class="score-dot">Score ${deal._score}</span></p>
        <h1>${esc(deal.product)}</h1>
        <div class="verdict-box ${v.cls}-box">
          <h2>Is it really a deal? <span>${v.label}</span></h2>
          <p>${esc(verdictReason(deal))}</p>
          <p class="muted">${esc(v.blurb)}</p>
        </div>
        <h3>Same product, other stores</h3>
        <table class="ladder">
          <thead><tr><th>Store</th><th>Price</th><th>vs. here</th></tr></thead>
          <tbody>${ladder.map((r) => `<tr class="${r.here ? 'is-here' : ''}"><td>${esc(r.store)}${r.here ? ' <span class="muted">(this deal)</span>' : ''}</td><td>${money(r.price)}</td><td>${ladderGap(r, deal)}</td></tr>`).join('')}</tbody>
        </table>
        ${ladder.length === 1 ? `<p class="muted small">${esc(deal.source)} named no other store for this product when we read it.</p>` : `<p class="muted small">Other stores' prices as ${esc(deal.source)} listed them at the same check.</p>`}
        <h3>Where this price was read</h3>
        <dl class="facts">
          <div><dt>Checked</dt><dd>${checkedAt(deal.checked)}</dd></div>
          <div><dt>Read at</dt><dd><a href="${esc(deal.sourceUrl)}" target="_blank" rel="noopener">${esc(deal.source)}</a> <span class="muted">(${esc(host(deal.sourceUrl))})</span></dd></div>
          <div><dt>Usual price</dt><dd>${money(deal.was)} <span class="muted">(${esc(deal.wasLabel)}, as the source gives it)</span></dd></div>
          <div><dt>Store link</dt><dd><a href="${esc(deal.url)}" target="_blank" rel="noopener">${esc(host(deal.url))}</a></dd></div>
        </dl>
      </section>
      <aside class="buybox">
        <p class="buy-price"><strong>${money(deal.price)}</strong> <span class="was">${money(deal.was)}</span></p>
        <p><span class="off-tag">${percent(deal._off)} off</span> you save ${money(deal._saved)}</p>
        ${deal.code ? `<p class="buy-code">Code or condition: <span class="code">${esc(deal.code)}</span></p>` : '<p class="muted small">No code needed, as listed.</p>'}
        <a class="btn btn-hot btn-wide" href="${esc(deal.url)}" target="_blank" rel="noopener">Shop at ${esc(deal.store)} ↗</a>
        <ul class="before">
          <li>Price read ${checkedAt(deal.checked)}; Black Friday prices change by the hour.</li>
          <li>Match the model number on the store page before you pay.</li>
          ${deal.code ? '<li>Apply the code or condition above at checkout.</li>' : ''}
        </ul>
      </aside>
    </div>
    ${related.length ? `<h3 class="related-h">More ${esc(deal.category.toLowerCase())} deals</h3><div class="related">${related.map(relatedHtml).join('')}</div>` : ''}`;
  window.scrollTo(0, 0);
}

/** How another store's price compares with this deal's: dearer in green (this deal wins), cheaper in red, or the same. */
function ladderGap(row, deal) {
  if (row.here) return '—';
  const gap = Math.round((row.price - deal.price) * 100) / 100;
  if (gap > 0) return `<span class="beat">+${money(gap)} more</span>`;
  if (gap < 0) return `<span class="off">${money(-gap)} less</span>`;
  return '<span class="muted">same price</span>';
}

function relatedHtml(d) {
  const v = VERDICTS[d._verdict];
  return `<a class="mini" href="#/deal/${encodeURIComponent(d.id)}">
    <span class="mini-top"><span class="store-tag">${esc(d.store)}</span><span class="verdict ${v.cls}">${v.label}</span></span>
    <span class="mini-name">${esc(d.product)}</span>
    <span class="mini-price"><strong>${money(d.price)}</strong> <span class="was">${money(d.was)}</span> <span class="off">−${percent(d._off)}</span></span></a>`;
}
