import { getDomain } from 'tldts'
import { minimatch } from 'minimatch'

/**
 * Normalize a URL for crawl bookkeeping: http(s) only, lowercased host, no fragment,
 * no default port, no trailing slash (except root). Query string is preserved.
 * Returns null for non-http(s) or unparseable URLs.
 */
export function normalizeUrl(href: string, base?: string): string | null {
  let u: URL
  try {
    u = base ? new URL(href, base) : new URL(href)
  } catch {
    return null
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
  u.hash = ''
  u.hostname = u.hostname.toLowerCase()
  if (
    (u.protocol === 'http:' && u.port === '80') ||
    (u.protocol === 'https:' && u.port === '443')
  ) {
    u.port = ''
  }
  if (u.pathname !== '/' && u.pathname.endsWith('/')) {
    u.pathname = u.pathname.replace(/\/+$/, '')
  }
  return u.toString()
}

/** Registrable domain (eTLD+1) of a URL, or null. */
export function registrableDomain(url: string): string | null {
  return getDomain(url) ?? null
}

/**
 * True when both URLs are in the same crawl scope. Normally compares the registrable
 * domain (eTLD+1); for hosts with no registrable domain (localhost, raw IPs, custom TLDs)
 * it falls back to exact hostname equality so local/dev servers remain crawlable.
 */
export function sameApex(a: string, b: string): boolean {
  const da = registrableDomain(a)
  const db = registrableDomain(b)
  if (da !== null && db !== null) return da === db
  try {
    return new URL(a).hostname === new URL(b).hostname
  } catch {
    return false
  }
}

/** Pathname of a URL ('' for unparseable). */
export function pathnameOf(url: string): string {
  try {
    return new URL(url).pathname
  } catch {
    return ''
  }
}

/**
 * True if the URL matches any exclusion glob. Each glob is tested against both the
 * full URL and the pathname, so patterns like "**\/logout*" or "https://x/admin/**" work.
 */
export function matchesAnyGlob(url: string, globs: string[]): boolean {
  if (globs.length === 0) return false
  const path = pathnameOf(url)
  const opts = { nocase: true, dot: true }
  return globs.some((g) => {
    const pattern = g.trim()
    if (!pattern) return false
    return minimatch(url, pattern, opts) || minimatch(path, pattern, opts)
  })
}
