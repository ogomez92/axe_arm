import type { WebContents, WebFrameMain } from 'electron'
import { registrableDomain } from '@shared/url-utils'

export interface FrameWalkResult {
  /** Same-apex frames (including the main frame) that should be analysed. */
  analyzable: WebFrameMain[]
  /** URLs of cross-domain frames recorded but not analysed. */
  externalFrames: string[]
}

/**
 * Partition the frame tree: same-registrable-domain frames are analyzable; cross-domain
 * frames (typically ads/embeds) are recorded and skipped.
 */
export function walkFrames(wc: WebContents, apex: string | null): FrameWalkResult {
  const main = wc.mainFrame
  const analyzable: WebFrameMain[] = []
  const externalFrames: string[] = []

  let all: WebFrameMain[] = []
  try {
    all = main.framesInSubtree
  } catch {
    all = [main]
  }

  for (const frame of all) {
    if (frame === main) {
      analyzable.push(frame)
      continue
    }
    const url = frame.url
    if (!url || url === 'about:blank') continue
    const dom = registrableDomain(url)
    if (apex && dom === apex) {
      analyzable.push(frame)
    } else {
      externalFrames.push(url)
    }
  }

  return { analyzable, externalFrames }
}

/** Build a human-readable frame path (root -> frame), excluding the main frame. */
export function framePathOf(frame: WebFrameMain, main: WebFrameMain): string[] {
  const path: string[] = []
  let f: WebFrameMain | null = frame
  while (f && f !== main) {
    path.unshift(f.name || f.url)
    f = f.parent
  }
  return path
}
