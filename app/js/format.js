// Formatting helpers: money, percentages, check times and safe HTML text.

const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** $1,299 for whole dollars, $19.99 when there are cents. */
export function money(value) {
  return Number.isInteger(value) ? usd0.format(value) : usd2.format(value);
}

/** 0.4567 -> "46%". */
export function percent(fraction) {
  return `${Math.round(fraction * 100)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11-28T16:40Z" -> "Nov 28, 16:40 UTC" (always UTC, so every visitor reads the same time). */
export function checkedAt(iso) {
  const t = new Date(iso);
  const hh = String(t.getUTCHours()).padStart(2, '0');
  const mm = String(t.getUTCMinutes()).padStart(2, '0');
  return `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()}, ${hh}:${mm} UTC`;
}

/** Short form for dense rows: "16:40 UTC" when it is the same day as `reference`, else "Nov 27 16:40". */
export function checkedShort(iso, reference) {
  const t = new Date(iso);
  const r = new Date(reference);
  const hh = String(t.getUTCHours()).padStart(2, '0');
  const mm = String(t.getUTCMinutes()).padStart(2, '0');
  const sameDay = t.getUTCDate() === r.getUTCDate() && t.getUTCMonth() === r.getUTCMonth();
  return sameDay ? `${hh}:${mm} UTC` : `${MONTHS[t.getUTCMonth()]} ${t.getUTCDate()} ${hh}:${mm}`;
}

/** The host of a URL without "www.", for "read at bestbuy.com". */
export function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape text for innerHTML. */
export function esc(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}
