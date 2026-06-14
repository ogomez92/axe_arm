// Element-level dedup: collapse the SAME element repeated across pages (footer link on
// every page) into one finding. Signature = ruleId + normalized outerHTML (volatile
// attributes stripped), with a CSS-selector fallback when the HTML is too unstable.

/** Attributes whose values are commonly generated per render and must be ignored. */
const VOLATILE_ATTR = new RegExp(
  '\\s(?:' +
    [
      'id',
      'nonce',
      'data-reactid',
      'data-react-checksum',
      'data-testid',
      'data-v-[0-9a-f]+',
      'data-reactroot',
      'aria-describedby',
      'aria-labelledby',
      'aria-controls',
      'aria-owns',
      'for'
    ].join('|') +
    ')="[^"]*"',
  'gi'
)

// CSS-in-JS / CSS-module hashed class tokens (emotion/styled-components/JSS/CSS Modules).
const HASHED_CLASS_TOKEN =
  /\b(?:css|sc|jss|emotion|makeStyles|MuiBox|chakra)-[A-Za-z0-9]+\b|\b[A-Za-z][\w-]*__[A-Za-z0-9]+(?:___[A-Za-z0-9]{4,})?\b|\b[A-Za-z][\w-]*_[a-z0-9]{5,}\b/g

/** Strip volatile attributes/classes and collapse whitespace so equivalent elements match. */
export function stripVolatileAttributes(html: string): string {
  let out = html.replace(VOLATILE_ATTR, '')
  out = out.replace(/class="([^"]*)"/gi, (_m, cls: string) => {
    const cleaned = cls
      .replace(HASHED_CLASS_TOKEN, '')
      .replace(/\s+/g, ' ')
      .trim()
    return cleaned ? `class="${cleaned}"` : ''
  })
  // Drop cache-busting query strings inside src/href.
  out = out.replace(/(src|href)="([^"]*?)\?[^"]*"/gi, '$1="$2"')
  return out.replace(/\s+/g, ' ').trim().toLowerCase()
}

/** A normalized snippet is "stable" enough to key on when it has real structure left. */
export function isStableHtml(normalized: string): boolean {
  if (normalized.length < 8) return false
  // If, after stripping, the snippet is still dominated by a long opaque token, distrust it.
  const longOpaque = normalized.match(/[a-z0-9]{16,}/g)
  return !longOpaque || longOpaque.length === 0
}

/** 32-bit FNV-1a hash as an 8-char hex string. */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

/**
 * Dedup signature for an axe node. Identical elements across pages produce the same
 * signature regardless of generated ids/nonces/hashed classes.
 */
export function findingSignature(ruleId: string, outerHTML: string, cssTarget: string[]): string {
  const norm = stripVolatileAttributes(outerHTML ?? '')
  if (norm && isStableHtml(norm)) {
    return `${ruleId}|html|${fnv1a(norm)}`
  }
  return `${ruleId}|sel|${cssTarget.join(' ')}`
}
