import { randomUUID } from 'node:crypto'
import Ajv, { type AnySchema } from 'ajv'
import addFormats from 'ajv-formats'
import type { ProjectFile } from '@shared/models'
import type { ExportIssue, ExportReport } from '@shared/report-schema'
import { EXPORT_REPORT_JSON_SCHEMA } from '@shared/report-schema'
import { buildLocation } from '@shared/mapping'
import { scanById } from '@shared/scan-metrics'
import { readScreenshot } from './ProjectStore'
import { projectDir } from './paths'

const ajv = new Ajv({ allErrors: true })
addFormats(ajv)
const validateFn = ajv.compile(EXPORT_REPORT_JSON_SCHEMA as unknown as AnySchema)

async function dataUri(dir: string, relPath: string): Promise<string | undefined> {
  try {
    const buf = await readScreenshot(dir, relPath)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return undefined
  }
}

/** Assemble the export report from one scan (Pass-2 entries > Pass-1 enriched > raw seeds). */
export async function buildExportReport(
  project: ProjectFile,
  scanId?: string,
  includeScreenshots = true
): Promise<ExportReport> {
  const dir = projectDir(project.id)
  const scan = scanById(project, scanId)
  const findings = scan?.findings ?? []
  const pages = scan?.pages ?? []
  const pass2 = scan?.pass2 ?? []
  const byId = new Map(findings.map((f) => [f.id, f] as const))
  const now = new Date().toISOString()
  const issues: ExportIssue[] = []
  const pageSet = new Set<string>()
  for (const p of pages) {
    if (p.status === 'scanned') pageSet.add(p.pageLabel)
  }

  const shotFor = async (rel?: string): Promise<string | undefined> => {
    if (!includeScreenshots || !rel) return undefined
    return dataUri(dir, rel)
  }

  if (pass2.length > 0) {
    for (const e of pass2) {
      const rep = byId.get(e.representativeFindingId)
      const location = rep ? buildLocation(rep.cssTarget, rep.primaryUrl, rep.framePath) : ''
      const screenshot = await shotFor(rep?.elementScreenshot)
      pageSet.add(e.pageLabel)
      issues.push(
        cleanIssue({
          page: e.pageLabel,
          criterionNumber: e.criterionNumber,
          title: e.title,
          description: e.description,
          location,
          screenshot,
          notes: e.notes,
          priority: e.priority,
          needsReview: e.needsReview,
          id: randomUUID(),
          createdAt: now,
          updatedAt: now
        })
      )
    }
  } else {
    for (const f of findings) {
      const p1 = f.pass1
      const location = buildLocation(f.cssTarget, f.primaryUrl, f.framePath)
      const screenshot = await shotFor(f.elementScreenshot)
      pageSet.add(f.primaryPageLabel)
      issues.push(
        cleanIssue({
          page: f.primaryPageLabel,
          criterionNumber: p1?.criterionNumber || f.criterionNumber,
          title: p1?.title || f.help || f.ruleId,
          description: p1?.description || f.help || '',
          location,
          screenshot,
          notes: p1?.notes || (f.helpUrl ? `Reference: ${f.helpUrl}` : ''),
          priority: p1?.priority ?? f.priority,
          needsReview: p1?.needsReview ?? f.needsReview,
          id: randomUUID(),
          createdAt: now,
          updatedAt: now
        })
      )
    }
  }

  return {
    id: project.id,
    name: project.name,
    pages: Array.from(pageSet),
    issues,
    createdAt: project.createdAt,
    updatedAt: now
  }
}

/** Drop an undefined screenshot key so the schema's optional field stays absent. */
function cleanIssue(issue: ExportIssue): ExportIssue {
  if (issue.screenshot === undefined) {
    const { screenshot, ...rest } = issue
    void screenshot
    return rest as ExportIssue
  }
  return issue
}

export interface ValidationResult {
  ok: boolean
  errors: string
}

export function validateReport(report: unknown): ValidationResult {
  const ok = validateFn(report) as boolean
  if (ok) return { ok: true, errors: '' }
  const errors = (validateFn.errors ?? [])
    .map((e) => `${e.instancePath || '(root)'} ${e.message ?? ''}`.trim())
    .join('; ')
  return { ok: false, errors }
}
