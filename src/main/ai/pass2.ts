import type { Finding, Pass2Entry, Priority, ProjectFile, Scan } from '@shared/models'
import { EVT } from '@shared/ipc-contract'
import { PASS2_SCHEMA, type Pass2Output, type Pass2OutputEntry } from '@shared/ai-schemas'
import { worstPriority } from '@shared/mapping'
import { computeMetrics } from '@shared/scan-metrics'
import { broadcast } from '../ipc/events'
import { writeProject } from '../persistence/ProjectStore'
import { SYSTEM_PROMPT } from './system-prompt'
import type { AiClient } from './AnthropicClient'

function effectivePriority(f: Finding): Priority {
  return f.pass1?.priority ?? f.priority
}
function effectiveNeedsReview(f: Finding): boolean {
  return f.pass1?.needsReview ?? f.needsReview
}

function buildPass2Prompt(items: unknown): string {
  return [
    'You are consolidating individually-interpreted accessibility findings into a concise report.',
    'Group the findings below by (page × WCAG criterion / nature of issue). For each group produce ONE consolidated entry that:',
    '- has a clear title naming the issue and the page,',
    '- describes WHERE on the page the failures occur (e.g. "footer links and the main navigation menu"),',
    '- gives combined, actionable remediation notes,',
    '- sets priority to the most severe (lowest number) in the group,',
    '- lists every grouped finding id in memberFindingIds and picks one representativeFindingId from them.',
    'Every finding id below must appear in exactly one group. Do not drop any finding.',
    '',
    'Findings (JSON):',
    JSON.stringify(items)
  ].join('\n')
}

function normalizeEntry(e: Pass2OutputEntry, byId: Map<string, Finding>): Pass2Entry {
  const members = e.memberFindingIds.filter((id) => byId.has(id))
  const memberFindingIds =
    members.length > 0 ? members : byId.has(e.representativeFindingId) ? [e.representativeFindingId] : []
  const representativeFindingId = byId.has(e.representativeFindingId)
    ? e.representativeFindingId
    : (memberFindingIds[0] ?? '')
  const priorities = memberFindingIds.map((id) => effectivePriority(byId.get(id)!))
  const priority = priorities.length > 0 ? worstPriority(priorities) : e.priority
  const needsReview =
    memberFindingIds.some((id) => effectiveNeedsReview(byId.get(id)!)) || e.needsReview

  return {
    pageLabel: e.pageLabel,
    criterionNumber: e.criterionNumber,
    nature: e.nature ?? '',
    title: e.title,
    description: e.description,
    notes: e.notes,
    priority,
    needsReview,
    representativeFindingId,
    memberFindingIds
  }
}

/** Consolidate all Pass-1 results into per-(page × criterion) report entries. */
export async function runPass2(
  project: ProjectFile,
  scan: Scan,
  client: AiClient
): Promise<Pass2Entry[]> {
  const interpreted = scan.findings.filter((f) => f.pass1)
  if (interpreted.length === 0) {
    scan.pass2 = []
    scan.metrics = computeMetrics(scan)
    await writeProject(project)
    broadcast(EVT.aiPass2Done, { entries: [] })
    return []
  }

  const items = interpreted.map((f) => ({
    findingId: f.id,
    page: f.primaryPageLabel,
    criterion: f.pass1?.criterionNumber || f.criterionNumber,
    rule: f.ruleId,
    title: f.pass1?.title ?? '',
    description: f.pass1?.description ?? '',
    priority: effectivePriority(f)
  }))

  const out = await client.structuredCall<Pass2Output>({
    system: SYSTEM_PROMPT,
    userText: buildPass2Prompt(items),
    images: [],
    jsonSchema: PASS2_SCHEMA
  })

  const byId = new Map(interpreted.map((f) => [f.id, f] as const))
  const entries = (out.entries ?? []).map((e) => normalizeEntry(e, byId))

  scan.pass2 = entries
  scan.scanState = 'reported'
  scan.metrics = computeMetrics(scan)
  await writeProject(project)
  broadcast(EVT.aiPass2Done, { entries })
  return entries
}
