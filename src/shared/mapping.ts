import type { AxeResultType, Impact, Priority } from './models'

// Deterministic axe -> report-schema mapping. Claude (Pass 1) may override criterion/
// priority/needsReview; the export prefers the override when present, else these seeds.

/** Rules whose axe tags don't carry a numeric WCAG SC tag — provide the criterion explicitly. */
const EXPLICIT_RULE_CRITERION: Record<string, string> = {
  'color-contrast': '1.4.3',
  'color-contrast-enhanced': '1.4.6',
  'target-size': '2.5.8',
  'link-in-text-block': '1.4.1',
  'meta-viewport': '1.4.4',
  'meta-viewport-large': '1.4.4',
  'focus-order-semantics': '2.4.3',
  'frame-focusable-content': '2.1.1',
  'scrollable-region-focusable': '2.1.1'
}

const RE_WCAG_TAG = /^wcag(\d)(\d)(\d+)$/

/**
 * Derive a WCAG success-criterion number ("1.3.1") from axe tags, falling back to a
 * per-rule override table, else "". Picks the first numeric tag found.
 */
export function tagToCriterion(ruleId: string, tags: string[]): string {
  for (const tag of tags) {
    const m = RE_WCAG_TAG.exec(tag)
    if (m) return `${m[1]}.${m[2]}.${m[3]}`
  }
  return EXPLICIT_RULE_CRITERION[ruleId] ?? ''
}

/** Map axe impact to report priority (1 = blocker … 3 = minor). */
export function impactToPriority(impact: Impact): Priority {
  switch (impact) {
    case 'critical':
      return 1
    case 'serious':
      return 2
    case 'moderate':
      return 2
    case 'minor':
      return 3
    default:
      return 3
  }
}

/** axe 'incomplete' results require human review; 'violations' are definite. */
export function resultTypeToNeedsReview(type: AxeResultType): boolean {
  return type === 'incomplete'
}

/** Worst (lowest-numbered) priority in a set, defaulting to 3 when empty. */
export function worstPriority(priorities: Priority[]): Priority {
  return priorities.reduce<Priority>((worst, p) => (p < worst ? p : worst), 3)
}

/** Build the report 'location' string from selector, URL, and optional frame path. */
export function buildLocation(cssTarget: string[], url: string, framePath?: string[]): string {
  const selector = cssTarget.join(' > ')
  const frame = framePath && framePath.length > 0 ? `[frame ${framePath.join(' > ')}] ` : ''
  return `${frame}${selector} @ ${url}`.trim()
}
