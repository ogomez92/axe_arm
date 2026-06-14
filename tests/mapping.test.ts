import { describe, it, expect } from 'vitest'
import {
  tagToCriterion,
  impactToPriority,
  resultTypeToNeedsReview,
  worstPriority,
  buildLocation
} from '@shared/mapping'

describe('tagToCriterion', () => {
  it('parses a numeric wcag tag', () => {
    expect(tagToCriterion('image-alt', ['cat.text-alternatives', 'wcag2a', 'wcag111'])).toBe(
      '1.1.1'
    )
    expect(tagToCriterion('color-contrast', ['cat.color', 'wcag2aa', 'wcag143'])).toBe('1.4.3')
  })

  it('falls back to the per-rule override table', () => {
    expect(tagToCriterion('target-size', ['cat.sensory-and-visual-cues'])).toBe('2.5.8')
  })

  it('returns empty string when unknown', () => {
    expect(tagToCriterion('mystery-rule', ['cat.x'])).toBe('')
  })
})

describe('impactToPriority', () => {
  it('maps impacts', () => {
    expect(impactToPriority('critical')).toBe(1)
    expect(impactToPriority('serious')).toBe(2)
    expect(impactToPriority('moderate')).toBe(2)
    expect(impactToPriority('minor')).toBe(3)
    expect(impactToPriority(null)).toBe(3)
  })
})

describe('resultTypeToNeedsReview', () => {
  it('flags incomplete results', () => {
    expect(resultTypeToNeedsReview('incomplete')).toBe(true)
    expect(resultTypeToNeedsReview('violations')).toBe(false)
  })
})

describe('worstPriority', () => {
  it('returns the lowest number', () => {
    expect(worstPriority([3, 1, 2])).toBe(1)
    expect(worstPriority([3, 3])).toBe(3)
    expect(worstPriority([])).toBe(3)
  })
})

describe('buildLocation', () => {
  it('joins selector and url', () => {
    expect(buildLocation(['div', 'a'], 'https://x.com/y')).toBe('div > a @ https://x.com/y')
  })
  it('prefixes the frame path', () => {
    expect(buildLocation(['a'], 'https://x.com/y', ['iframe#vid'])).toBe(
      '[frame iframe#vid] a @ https://x.com/y'
    )
  })
})
