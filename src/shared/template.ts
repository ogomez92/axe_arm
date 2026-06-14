// Pure URL path-template signature: genericize dynamic-looking path segments so that
// near-identical pages collapse to one signature (e.g. /article/the-fed-9f3 -> /article/{slug}).

const RE_NUMERIC = /^\d+$/
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RE_HEX_HASH = /^[0-9a-f]{8,}$/i
const RE_DATE = /^\d{4}-\d{2}-\d{2}$/
// Short all-caps token, at least one letter (stock tickers, currency codes, etc.).
const RE_SYM = /^(?=.*[A-Z])[A-Z0-9]{2,6}$/

function genericizeSegment(seg: string): string {
  if (RE_NUMERIC.test(seg)) return '{id}'
  if (RE_UUID.test(seg)) return '{uuid}'
  if (RE_DATE.test(seg)) return '{date}'
  if (RE_HEX_HASH.test(seg)) return '{hash}'

  const hasLetter = /[a-z]/i.test(seg)
  const hasDigit = /\d/.test(seg)
  const hasHyphen = seg.includes('-') || seg.includes('_')

  // Hyphenated/underscored slug, or any long mixed alphanumeric token.
  if (hasLetter && (hasHyphen ? seg.length >= 4 : hasDigit && seg.length >= 6)) {
    return '{slug}'
  }
  // Short all-caps symbol (AAPL, TSLA, USD) — kept distinct from lowercase words.
  if (RE_SYM.test(seg)) return '{sym}'

  return seg
}

/**
 * Compute the template signature for a pathname. Query/fragment must already be stripped.
 * Root path ("/" or "") returns "/".
 */
export function templateSignature(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return '/'
  return '/' + segments.map((s) => genericizeSegment(decodeSafe(s))).join('/')
}

function decodeSafe(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
