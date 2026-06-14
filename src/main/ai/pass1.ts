import type { Finding, ProjectFile, Scan } from '@shared/models'
import { EVT } from '@shared/ipc-contract'
import { PASS1_SCHEMA, type Pass1Output } from '@shared/ai-schemas'
import { buildLocation } from '@shared/mapping'
import { computeMetrics } from '@shared/scan-metrics'
import { broadcast } from '../ipc/events'
import { writeProject } from '../persistence/ProjectStore'
import { SYSTEM_PROMPT } from './system-prompt'
import { screenshotBase64 } from './image'
import type { AiClient, AiImage } from './AnthropicClient'

function buildPass1Prompt(f: Finding): string {
  const loc = buildLocation(f.cssTarget, f.primaryUrl, f.framePath)
  return [
    `axe rule: ${f.ruleId}`,
    `axe help: ${f.help}`,
    `help URL: ${f.helpUrl}`,
    `axe impact: ${f.impact ?? 'n/a'}`,
    `axe result type: ${f.resultType}`,
    `seed WCAG criterion: ${f.criterionNumber || '(none derived)'}`,
    `seed priority: ${f.priority}`,
    `page: ${f.primaryPageLabel}`,
    `location: ${loc}`,
    `occurrences across scanned pages: ${f.occurrences.length}`,
    `element HTML: ${f.htmlSnippet.slice(0, 2000)}`,
    '',
    'Interpret this issue for the report. Use the screenshot if one is provided.'
  ].join('\n')
}

/** Interpret each selected finding individually; stores the result on finding.pass1. */
export async function runPass1(
  project: ProjectFile,
  scan: Scan,
  findingIds: string[],
  client: AiClient
): Promise<number> {
  const ids = new Set(findingIds)
  const targets = scan.findings.filter((f) => ids.has(f.id))
  const total = targets.length
  let done = 0

  for (const finding of targets) {
    try {
      const images: AiImage[] = []
      if (finding.elementScreenshot) {
        const b64 = await screenshotBase64(project.id, finding.elementScreenshot)
        if (b64) images.push({ base64: b64 })
      }

      const out = await client.structuredCall<Pass1Output>({
        system: SYSTEM_PROMPT,
        userText: buildPass1Prompt(finding),
        images,
        jsonSchema: PASS1_SCHEMA
      })

      finding.pass1 = {
        findingId: finding.id,
        title: out.title,
        description: out.description,
        notes: out.notes,
        criterionNumber: out.criterionNumber,
        priority: out.priority,
        needsReview: out.needsReview,
        model: project.aiSettings.model,
        createdAt: new Date().toISOString()
      }
      done++
      await writeProject(project)
      broadcast(EVT.aiPass1Progress, { done, total, lastFindingId: finding.id })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      broadcast(EVT.aiError, { stage: 'pass1', findingId: finding.id, message })
      broadcast(EVT.aiPass1Progress, { done, total, error: message })
    }
  }

  // Pass-1 can override priorities, so refresh the cached per-priority metrics.
  scan.metrics = computeMetrics(scan)
  await writeProject(project)
  broadcast(EVT.aiPass1Done, { count: done })
  return done
}
