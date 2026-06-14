import { describe, it, expect } from 'vitest'
import {
  normalizeUrl,
  registrableDomain,
  sameApex,
  matchesAnyGlob,
  pathnameOf
} from '@shared/url-utils'

describe('normalizeUrl', () => {
  it('lowercases host, drops fragment and trailing slash, keeps path case', () => {
    expect(normalizeUrl('https://Example.com/Path/#frag')).toBe('https://example.com/Path')
  })
  it('keeps the root slash', () => {
    expect(normalizeUrl('https://x.com/')).toBe('https://x.com/')
  })
  it('strips default ports', () => {
    expect(normalizeUrl('http://x.com:80/a')).toBe('http://x.com/a')
    expect(normalizeUrl('https://x.com:443/a')).toBe('https://x.com/a')
  })
  it('preserves query strings', () => {
    expect(normalizeUrl('https://x.com/s?q=1')).toBe('https://x.com/s?q=1')
  })
  it('resolves relative URLs against a base', () => {
    expect(normalizeUrl('/rel', 'https://x.com/base/')).toBe('https://x.com/rel')
  })
  it('rejects non-http(s)', () => {
    expect(normalizeUrl('mailto:a@b.com')).toBeNull()
    expect(normalizeUrl('javascript:void(0)')).toBeNull()
    expect(normalizeUrl('not a url')).toBeNull()
  })
})

describe('registrableDomain / sameApex', () => {
  it('computes eTLD+1', () => {
    expect(registrableDomain('https://www.wsj.com/x')).toBe('wsj.com')
    expect(registrableDomain('https://blogs.wsj.com/y')).toBe('wsj.com')
  })
  it('compares apex domains', () => {
    expect(sameApex('https://www.wsj.com', 'https://blogs.wsj.com')).toBe(true)
    expect(sameApex('https://www.wsj.com', 'https://doubleclick.net')).toBe(false)
  })
  it('falls back to hostname for localhost / IPs', () => {
    expect(sameApex('http://127.0.0.1:5173/', 'http://127.0.0.1:5173/about')).toBe(true)
    expect(sameApex('http://localhost:3000/', 'http://localhost:3000/x')).toBe(true)
    expect(sameApex('http://localhost:3000/', 'http://127.0.0.1:3000/')).toBe(false)
  })
})

describe('matchesAnyGlob', () => {
  it('matches against the path', () => {
    expect(matchesAnyGlob('https://x.com/admin/users', ['/admin/**'])).toBe(true)
    expect(matchesAnyGlob('https://x.com/home', ['/admin/**'])).toBe(false)
  })
  it('matches against the full url', () => {
    expect(matchesAnyGlob('https://x.com/logout?next=1', ['**/logout*'])).toBe(true)
  })
  it('returns false for empty glob list', () => {
    expect(matchesAnyGlob('https://x.com/a', [])).toBe(false)
  })
})

describe('pathnameOf', () => {
  it('extracts pathname', () => {
    expect(pathnameOf('https://x.com/a/b?q=1')).toBe('/a/b')
  })
})
