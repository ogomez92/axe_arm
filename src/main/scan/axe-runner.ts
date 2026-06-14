import axe from 'axe-core'
import type { WebContents, WebFrameMain } from 'electron'
import type { AxeResultType, Impact } from '@shared/models'
import { AXE_WCAG22AA_TAGS } from '@shared/constants'
import { walkFrames, framePathOf } from './frame-walk'

export interface AxeNode {
  html: string
  target: string[]
  failureSummary: string
}

export interface AxeResult {
  ruleId: string
  impact: Impact
  tags: string[]
  help: string
  helpUrl: string
  description: string
  resultType: AxeResultType
  nodes: AxeNode[]
  framePath: string[]
}

export interface AxeRunOutput {
  results: AxeResult[]
  externalFrames: string[]
}

const RUN_OPTIONS = {
  runOnly: { type: 'tag', values: [...AXE_WCAG22AA_TAGS] },
  resultTypes: ['violations', 'incomplete'],
  // We run axe per-frame, so disable axe's own iframe recursion entirely.
  iframes: false
}

/** JS executed inside each frame: inject axe, run it, return a trimmed result array. */
function buildFrameScript(): string {
  const opts = JSON.stringify(RUN_OPTIONS)
  return `${axe.source}
;(function(){
  function normTarget(t){
    return (t || []).map(function(x){ return Array.isArray(x) ? x.join(' ') : String(x); });
  }
  function pick(arr, rt){
    return (arr || []).map(function(v){
      return {
        ruleId: v.id,
        impact: v.impact || null,
        tags: v.tags || [],
        help: v.help || '',
        helpUrl: v.helpUrl || '',
        description: v.description || '',
        resultType: rt,
        nodes: (v.nodes || []).map(function(n){
          return { html: n.html || '', target: normTarget(n.target), failureSummary: n.failureSummary || '' };
        })
      };
    });
  }
  return window.axe.run(document, ${opts}).then(function(r){
    return pick(r.violations, 'violations').concat(pick(r.incomplete, 'incomplete'));
  });
})()`
}

async function runAxeOnFrame(frame: WebFrameMain, framePath: string[]): Promise<AxeResult[]> {
  const raw = (await frame.executeJavaScript(buildFrameScript(), true)) as Array<
    Omit<AxeResult, 'framePath'>
  >
  if (!Array.isArray(raw)) return []
  return raw.map((r) => ({ ...r, framePath }))
}

/**
 * Run axe across the main frame and all same-apex child frames. Cross-domain frames are
 * skipped and returned in `externalFrames`.
 */
export async function runAxe(wc: WebContents, apex: string | null): Promise<AxeRunOutput> {
  const { analyzable, externalFrames } = walkFrames(wc, apex)
  const main = wc.mainFrame
  const results: AxeResult[] = []

  for (const frame of analyzable) {
    const framePath = frame === main ? [] : framePathOf(frame, main)
    try {
      const frameResults = await runAxeOnFrame(frame, framePath)
      results.push(...frameResults)
    } catch {
      // Frame may have navigated/detached or blocked injection; skip it.
    }
  }

  return { results, externalFrames }
}
