// Forward-migration of persisted projects to the current schema (v2).
// Pure + dependency-light (Web Crypto global only) so it runs in main and tests.
// Inside src/shared, import siblings with relative paths (no @shared alias).

import type { ProjectFile, Scan } from './models'
import { computeMetrics } from './scan-metrics'

/** Shape of a legacy (schemaVersion 1) project where the scan was inlined. */
interface LegacyProjectFile {
  schemaVersion?: number
  id: string
  name: string
  createdAt: string
  updatedAt: string
  config: ProjectFile['config']
  aiSettings: ProjectFile['aiSettings']
  scanState?: Scan['scanState']
  pages?: Scan['pages']
  templates?: Scan['templates']
  findings?: Scan['findings']
  pass2?: Scan['pass2']
  // v2 fields (present when already migrated)
  scans?: Scan[]
  currentScanId?: string | null
}

function isV2(p: LegacyProjectFile): boolean {
  return p.schemaVersion === 2 && Array.isArray(p.scans)
}

/**
 * Return a v2 ProjectFile. v2 input is passed through; a v1 project has its single
 * inlined scan wrapped into scans[] (only if it actually held scan data — an
 * untouched 'idle' project migrates to an empty history).
 */
export function migrateProject(raw: unknown): ProjectFile {
  const p = raw as LegacyProjectFile
  if (isV2(p)) return raw as ProjectFile

  const scan: Scan = {
    id: crypto.randomUUID(),
    createdAt: p.createdAt,
    finishedAt: p.updatedAt,
    config: p.config,
    scanState: p.scanState ?? 'idle',
    pages: p.pages ?? [],
    templates: p.templates ?? [],
    findings: p.findings ?? [],
    pass2: p.pass2
  }
  scan.metrics = computeMetrics(scan)

  const hasData =
    scan.pages.length > 0 || scan.findings.length > 0 || (scan.scanState !== 'idle')

  return {
    schemaVersion: 2,
    id: p.id,
    name: p.name,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    config: p.config,
    aiSettings: p.aiSettings,
    scans: hasData ? [scan] : [],
    currentScanId: hasData ? scan.id : null
  }
}
