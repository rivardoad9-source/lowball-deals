// How Lowball reads and checks a price, and what each verdict means, with the counts from the current list.
import { esc } from '../format.js';
import { VERDICTS, VERDICT_ORDER } from '../verdict.js';

export function renderHow(el, deals, sources) {
  const byVerdict = new Map();
  for (const d of deals) byVerdict.set(d._verdict, (byVerdict.get(d._verdict) ?? 0) + 1);
  const storeReads = deals.filter((d) => /product page$/i.test(d.source)).length;
  el.innerHTML = `
    <article class="how">
      <h1>How Lowball checks a deal</h1>
      <p class="lede">Every deal here was read by Lowball's agent on Nov 27-28, 2026: at the store's own product page where the store let it load, otherwise in a deals source that names the store and the price. Nothing is estimated: the sale price, the usual price and any code are the ones that page showed, and the time is when it was read.</p>
      <ol class="steps">
        <li><strong>Find.</strong> Black Friday listings at stores and in deal roundups published from Nov 26 on. Older posts are left out, so no earlier sale's price slips in.</li>
        <li><strong>Read.</strong> Product, store, sale price, usual price (with the name the page gives it: list price, MSRP, regular price), code or condition, and the link to the product at the store.</li>
        <li><strong>Check.</strong> The discount is worked out from the two prices, never copied. Where the source names the same product at other stores, their prices are kept for the comparison table. ${storeReads} prices were read again on the store's own product page, and where it differed the store's price replaced the roundup's. A deal whose link could not be shown to open its product, or whose source gave only rounded prices, was left out.</li>
        <li><strong>Judge.</strong> Each deal gets a verdict from the evidence it carries (below) and a score from 1 to 99 that weighs the cut and that evidence.</li>
      </ol>
      <h2>What the verdicts mean</h2>
      <table class="ladder verdict-table">
        <thead><tr><th>Verdict</th><th>When</th><th>Deals</th></tr></thead>
        <tbody>${VERDICT_ORDER.map((k) => `<tr><td><span class="verdict ${VERDICTS[k].cls}">${VERDICTS[k].label}</span></td><td>${esc(VERDICTS[k].blurb)}</td><td>${byVerdict.get(k) ?? 0}</td></tr>`).join('')}</tbody>
      </table>
      <h2>Where the prices were read</h2>
      <ul class="sources">${sources.map(([name, n]) => `<li>${esc(name)} <b>${n}</b></li>`).join('')}</ul>
      <p class="muted">Lowball is not paid by any store and its links carry no tracking of its own. If a price has moved since it was checked, the store's page is right and Lowball is out of date.</p>
    </article>`;
  window.scrollTo(0, 0);
}
