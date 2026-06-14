import { describe, it, expect } from 'vitest'
import { findingSignature, stripVolatileAttributes, isStableHtml } from '@shared/dedup'

describe('stripVolatileAttributes', () => {
  it('removes generated ids and hashed classes', () => {
    const a = '<a id="link-93f2" class="ft css-1a2b3c" href="/privacy">Privacy</a>'
    const b = '<a id="link-7c1d" class="ft css-9z8y7x" href="/privacy">Privacy</a>'
    expect(stripVolatileAttributes(a)).toBe(stripVolatileAttributes(b))
    expect(stripVolatileAttributes(a)).not.toContain('css-')
    expect(stripVolatileAttributes(a)).not.toContain('id=')
  })

  it('strips cache-busting query strings on src/href', () => {
    const out = stripVolatileAttributes('<img src="/logo.png?v=abc123" alt="">')
    expect(out).toContain('src="/logo.png"')
    expect(out).not.toContain('?v=')
  })
})

describe('isStableHtml', () => {
  it('treats short or opaque-token-dominated snippets as unstable', () => {
    expect(isStableHtml('<a>')).toBe(false)
    expect(isStableHtml('<div data-x="abcdef0123456789ghij">x</div>')).toBe(false)
  })
  it('treats real structure as stable', () => {
    expect(isStableHtml('<a class="ft" href="/privacy">privacy</a>')).toBe(true)
  })
})

describe('findingSignature', () => {
  it('collapses the same element with different generated ids', () => {
    const a = '<a id="link-93f2" class="ft css-1a2b3c" href="/privacy">Privacy</a>'
    const b = '<a id="link-7c1d" class="ft css-9z8y7x" href="/privacy">Privacy</a>'
    expect(findingSignature('link-name', a, ['a#link-93f2'])).toBe(
      findingSignature('link-name', b, ['a#link-7c1d'])
    )
  })

  it('differs by ruleId', () => {
    const html = '<button class="x">Go</button>'
    expect(findingSignature('button-name', html, ['button'])).not.toBe(
      findingSignature('color-contrast', html, ['button'])
    )
  })

  it('falls back to the selector when html is empty', () => {
    expect(findingSignature('image-alt', '', ['img:nth-child(2)'])).toBe(
      'image-alt|sel|img:nth-child(2)'
    )
  })
})
