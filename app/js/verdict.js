// The "is it really a deal?" verdict and the Lowball score, from the evidence each deal carries.
// Rules, in order (the first that matches decides):
//   NEW LOW   the source that showed the price says it is the lowest it has tracked
//   AT LOW    the source says it matches an earlier low (Prime Day, last Black Friday, an all-time low)
//   CHECK WAS a cut of 50% or more against a list, original or MSRP price (60% or more against any "was") that the
//             source does not back with any history: the "was" may be a price few people ever paid
//   STRONG    a cut of 30% or more
//   ROUTINE   a smaller cut, the kind the store runs outside Black Friday too

export const VERDICTS = {
  low: { label: 'New low', cls: 'verdict-low', blurb: 'The source says no lower price has been tracked.' },
  match: { label: 'At its low', cls: 'verdict-match', blurb: 'The source says it matches the best price seen before.' },
  good: { label: 'Strong', cls: 'verdict-good', blurb: '30% or more off the usual price, no padding sign.' },
  padded: { label: 'Check was', cls: 'verdict-padded', blurb: 'A 50-60%+ cut that no price history backs: the "was" may be padded.' },
  routine: { label: 'Routine', cls: 'verdict-routine', blurb: 'Under 30% off: a sale this store runs often.' },
};

export const VERDICT_ORDER = ['low', 'match', 'good', 'routine', 'padded'];

/** Fraction off: 1 - price / was. */
export function discount(deal) {
  return deal.was > 0 ? 1 - deal.price / deal.was : 0;
}

/** Dollars saved against the usual price. */
export function saving(deal) {
  return Math.round((deal.was - deal.price) * 100) / 100;
}

const LIST_LABELS = new Set(['list price', 'msrp', 'original price']);

/** A big cut nobody vouches for: 50%+ off a list/original price, or 60%+ off any "was", with no claim from the source. */
function unvouchedCut(deal, off) {
  if (deal.evidence) return false;
  return off >= 0.6 || (off >= 0.5 && LIST_LABELS.has(String(deal.wasLabel).toLowerCase()));
}

/** Which verdict a deal earns, by the rules above. */
export function verdictKey(deal) {
  if (deal.lowClaim === 'new_low') return 'low';
  if (deal.lowClaim === 'matches_low') return 'match';
  const off = discount(deal);
  if (unvouchedCut(deal, off)) return 'padded';
  if (off >= 0.3) return 'good';
  return 'routine';
}

/** The sentence shown under a verdict: the source's own words when it gave any. */
export function verdictReason(deal) {
  const key = verdictKey(deal);
  const source = shortSource(deal.source);
  if (deal.evidence) return `"${deal.evidence}", says ${source}.`;
  const was = /price|msrp/i.test(deal.wasLabel) ? deal.wasLabel : `${deal.wasLabel} price`;
  if (key === 'padded') return `${percent(discount(deal))} off the ${was}, but ${source} gives no history for it.`;
  if (key === 'good') return `${percent(discount(deal))} below the ${was}; ${source} gives no price history.`;
  return `Only ${percent(discount(deal))} below the ${was}; no sign it beats an ordinary sale.`;
}

/** "NBC Select best Black Friday deals (updated Nov 28)" -> "NBC Select". */
export function shortSource(source) {
  const cut = String(source).replace(/\s*\(.*?\)\s*/g, ' ').split(/\s+(?:best|black friday|cyber|deals|live|product page|\d{4})\b/i)[0].trim();
  return cut || source;
}

function percent(f) {
  return `${Math.round(f * 100)}%`;
}

/** Cheapest other store the source named for the same product, or null. */
export function bestOther(deal) {
  const others = deal.others ?? [];
  return others.length === 0 ? null : others.reduce((a, b) => (b.price < a.price ? b : a));
}

/**
 * Lowball score, 0 to 99: how good a buy this is right now. Half of it is the size of the cut (capped at 70% off),
 * the rest is evidence: a tracked new low or a matched low, beating the other stores named, and a penalty when the
 * cut is measured against a list price nobody vouches for.
 */
export function score(deal) {
  const off = Math.min(discount(deal), 0.7);
  let s = (off / 0.7) * 55;
  const key = verdictKey(deal);
  if (key === 'low') s += 34;
  else if (key === 'match') s += 26;
  else if (key === 'padded') s -= 18;
  else if (deal.evidence) s += 8;
  const other = bestOther(deal);
  if (other && other.price > deal.price) s += Math.min(10, ((other.price - deal.price) / deal.price) * 40);
  return Math.max(1, Math.min(99, Math.round(s)));
}
