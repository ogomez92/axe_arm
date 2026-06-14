// Pure metric/diff helpers for scan history + comparison.
// Shared by main (cache on finish), renderer (trends view), and tests.
// Inside src/shared, import siblings with relative paths (no @shared alias).

import type { Finding, Priority, ProjectFile, Scan, ScanDiff, ScanMetrics } from './models'

/** The scan the dashboard shows: currentScanId, falling back to the most recent. */
export function currentScan(project: ProjectFile): Scan | null {
  return (
    project.scans.find((s) => s.id === project.currentScanId) ??
    project.scans[project.scans.length - 1] ??
    null
  )
}

/** Resolve a scan by id, falling back to the current scan when id is absent. */
export function scanById(project: ProjectFile, scanId?: string | null): Scan | null {
  if (scanId) return project.scans.find((s) => s.id === scanId) ?? null
  return currentScan(project)
}

/** The scan immediately before the given one in history (null if it's the first). */
export function previousScan(project: ProjectFile, scanId: string): Scan | null {
  const i = project.scans.findIndex((s) => s.id === scanId)
  return i > 0 ? project.scans[i - 1] : null
}

/** Effective priority = Pass-1 override if present, else the axe-derived seed. */
export function effectivePriority(f: Finding): Priority {
  return f.pass1?.priority ?? f.priority
}

/** Count a scan's unique findings, split by effective priority, plus page/consolidation counts. */
export function computeMetrics(scan: Scan): ScanMetrics {
  const byPriority = { 1: 0, 2: 0, 3: 0 }
  for (const f of scan.findings) byPriority[effectivePriority(f)]++
  return {
    total: scan.findings.length,
    byPriority,
    pagesScanned: scan.pages.filter((p) => p.status === 'scanned').length,
    consolidated: scan.pass2?.length ?? 0
  }
}

/** Read cached metrics if present, otherwise compute on the fly. */
export function metricsOf(scan: Scan): ScanMetrics {
  return scan.metrics ?? computeMetrics(scan)
}

/** Stable cross-scan identity set: one entry per unique finding signature. */
function signatureSet(scan: Scan): Set<string> {
  return new Set(scan.findings.map((f) => f.signature))
}

/**
 * Compare a scan to the one before it by finding signature.
 * added = new this scan, resolved = gone since previous, persisting = in both.
 */
export function computeDiff(scan: Scan, previous: Scan | null): ScanDiff {
  if (!previous) {
    return { previousScanId: null, added: scan.findings.length, resolved: 0, persisting: 0 }
  }
  const current = signatureSet(scan)
  const prior = signatureSet(previous)
  let added = 0
  let persisting = 0
  for (const sig of current) (prior.has(sig) ? persisting++ : added++)
  let resolved = 0
  for (const sig of prior) if (!current.has(sig)) resolved++
  return { previousScanId: previous.id, added, resolved, persisting }
}

export interface TrendPoint {
  scanId: string
  createdAt: string
  /** 1-based index for compact axis labels (S1, S2, …). */
  index: number
  p1: number
  p2: number
  p3: number
  total: number
  diff: ScanDiff
}

/**
 * Per-scan series for the trends chart/table, oldest first.
 * Each point carries its priority breakdown and its diff vs the previous scan.
 */
export function buildTrendSeries(scans: Scan[]): TrendPoint[] {
  return scans.map((scan, i) => {
    const m = metricsOf(scan)
    return {
      scanId: scan.id,
      createdAt: scan.createdAt,
      index: i + 1,
      p1: m.byPriority[1],
      p2: m.byPriority[2],
      p3: m.byPriority[3],
      total: m.total,
      diff: computeDiff(scan, i > 0 ? scans[i - 1] : null)
    }
  })
}
