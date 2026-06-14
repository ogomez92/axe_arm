import { describe, it, expect } from 'vitest'
import { templateSignature } from '@shared/template'

describe('templateSignature', () => {
  it('returns / for root', () => {
    expect(templateSignature('/')).toBe('/')
    expect(templateSignature('')).toBe('/')
  })

  it('keeps static literal segments', () => {
    expect(templateSignature('/about')).toBe('/about')
    expect(templateSignature('/news/markets')).toBe('/news/markets')
  })

  it('genericizes hyphenated slugs', () => {
    expect(templateSignature('/article/the-fed-cuts-rates-9f3')).toBe('/article/{slug}')
    expect(templateSignature('/article/markets-rally-today-1a2')).toBe('/article/{slug}')
  })

  it('collapses two distinct article slugs to the same signature', () => {
    expect(templateSignature('/article/foo-bar-1')).toBe(
      templateSignature('/article/baz-qux-2')
    )
  })

  it('genericizes numeric ids and dates', () => {
    expect(templateSignature('/user/12345')).toBe('/user/{id}')
    expect(templateSignature('/2026/06/13/headline')).toBe('/{id}/{id}/{id}/headline')
  })

  it('genericizes uuids and hex hashes', () => {
    expect(templateSignature('/x/550e8400-e29b-41d4-a716-446655440000')).toBe('/x/{uuid}')
    expect(templateSignature('/assets/a1b2c3d4e5f6')).toBe('/assets/{hash}')
  })

  it('genericizes short all-caps symbols but not lowercase words', () => {
    expect(templateSignature('/market/AAPL')).toBe('/market/{sym}')
    expect(templateSignature('/market/TSLA')).toBe('/market/{sym}')
    expect(templateSignature('/market/about')).toBe('/market/about')
  })
})
