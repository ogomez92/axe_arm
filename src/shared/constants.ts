import type { ModelId } from './models'

/** Persistent Electron session partition shared by the login window and offscreen scanner. */
export const SCAN_PARTITION = 'persist:scan'

export const DEFAULT_SAMPLES_PER_TEMPLATE = 2
export const DEFAULT_MAX_PAGES = 100

export const DEFAULT_MODEL: ModelId = 'claude-opus-4-8'
export const SELECTABLE_MODELS: ModelId[] = [
  'claude-opus-4-8',
  'claude-sonnet-4-6',
  'claude-haiku-4-5'
]

/** axe-core tag set for WCAG 2.2 Level AA conformance. */
export const AXE_WCAG22AA_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa'
] as const

export const SCREENSHOT_JPEG_QUALITY = 72
export const SCREENSHOT_PADDING_CSS_PX = 12

/** Non-streaming max_tokens for the interpretation/consolidation calls. */
export const AI_MAX_TOKENS = 16000

/** Throttle interval for scan:progress events. */
export const PROGRESS_THROTTLE_MS = 200

/** Page navigation timeout (ms). */
export const NAV_TIMEOUT_MS = 30_000
