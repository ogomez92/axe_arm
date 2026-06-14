import { describe, it, expect } from 'vitest'
import type { Finding, PageRecord, Scan, ScanConfig, Priority } from '@shared/models'
import {
  computeMetrics,
  computeDiff,
  buildTrendSeries,
  currentScan,
  scanById,
  previousScan
} from '@shared/scan-metrics'
import { migrateProject } from '@shared/migrate'

const CONFIG: ScanConfig = {
  startUrl: 'https://example.com',
  excludeGlobs: [],
  maxPages: 50,
  samplesPerTemplate: 2,
  requireLogin: false
}

function finding(signature: string, priority: Priority, pass1Priority?: Priority): Finding {
  return {
    id: `id-${signature}`,
    ruleId: 'rule',
    signature,
    impact: 'serious',
    resultType: 'violations',
    help: 'help',
    helpUrl: 'https://help',
    htmlSnippet: '<a>',
    criterionNumber: '1.1.1',
    priority,
    needsReview: false,
    primaryUrl: 'https://example.com/',
    primaryPageLabel: 'Home',
    cssTarget: ['a'],
    occurrences: [{ url: 'https://example.com/', pageLabel: 'Home', cssTarget: ['a'] }],
    selectedForAi: true,
    ...(pass1Priority
      ? {
          pass1: {
            findingId: `id-${signature}`,
            title: 't',
            description: 'd',
            notes: 'n',
            priority: pass1Priority,
            model: 'claude-opus-4-8' as const,
            createdAt: '2026-01-01T00:00:00.000Z'
          }
        }
      : {})
  }
}

function page(status: PageRecord['status']): PageRecord {
  return { url: 'https://example.com/', pageLabel: 'Home', templateSignature: '/', status }
}

function scan(id: string, findings: Finding[], pages: PageRecord[] = [], pass2Count = 0): Scan {
  return {
    id,
    createdAt: '2026-06-01T00:00:00.000Z',
    config: CONFIG,
    scanState: 'scanned',
    pages,
    templates: [],
    findings,
    pass2: Array.from({ length: pass2Count }, () => ({
      pageLabel: 'Home',
      criterionNumber: '1.1.1',
      nature: '',
      title: 't',
      description: 'd',
      notes: '',
      priority: 1 as Priority,
      needsReview: false,
      representativeFindingId: 'x',
      memberFindingIds: ['x']
    }))
  }
}

describe('computeMetrics', () => {
  it('counts total, per-priority (pass1 override wins), pages scanned, consolidated', () => {
    const s = scan(
      's1',
      [finding('a', 1), finding('b', 2), finding('c', 3, 1)], // c seeded P3 but pass1 -> P1
      [page('scanned'), page('scanned'), page('skipped-template-covered')],
      2
    )
    const m = computeMetrics(s)
    expect(m.total).toBe(3)
    expect(m.byPriority).toEqual({ 1: 2, 2: 1, 3: 0 })
    expect(m.pagesScanned).toBe(2)
    expect(m.consolidated).toBe(2)
  })
})

describe('computeDiff', () => {
  it('reports all findings as added when there is no previous scan', () => {
    const s = scan('s1', [finding('a', 1), finding('b', 2)])
    expect(computeDiff(s, null)).toEqual({
      previousScanId: null,
      added: 2,
      resolved: 0,
      persisting: 0
    })
  })

  it('splits added / resolved / persisting by signature against the previous scan', () => {
    const prev = scan('s1', [finding('b', 1), finding('c', 1), finding('d', 1)])
    const cur = scan('s2', [finding('a', 1), finding('b', 1), finding('c', 1)])
    expect(computeDiff(cur, prev)).toEqual({
      previousScanId: 's1',
      added: 1, // a is new
      resolved: 1, // d disappeared
      persisting: 2 // b, c remain
    })
  })
})

describe('buildTrendSeries', () => {
  it('produces oldest-first points with 1-based index and diff vs previous', () => {
    const s1 = scan('s1', [finding('a', 1), finding('b', 2)])
    const s2 = scan('s2', [finding('b', 2), finding('c', 3)])
    const series = buildTrendSeries([s1, s2])
    expect(series.map((p) => p.index)).toEqual([1, 2])
    expect(series[0].diff.added).toBe(2) // first scan: all added
    expect(series[1].diff).toMatchObject({ previousScanId: 's1', added: 1, resolved: 1, persisting: 1 })
    expect(series[1]).toMatchObject({ p1: 0, p2: 1, p3: 1, total: 2 })
  })
})

describe('scan selectors', () => {
  const project = {
    schemaVersion: 2 as const,
    id: 'p',
    name: 'p',
    createdAt: '2026-06-01T00:00:00.000Z',
    updatedAt: '2026-06-01T00:00:00.000Z',
    config: CONFIG,
    aiSettings: { authMode: 'apiKey' as const, model: 'claude-opus-4-8' as const },
    scans: [scan('s1', []), scan('s2', [])],
    currentScanId: 's1'
  }

  it('currentScan honours currentScanId, scanById falls back, previousScan walks history', () => {
    expect(currentScan(project)?.id).toBe('s1')
    expect(scanById(project, 's2')?.id).toBe('s2')
    expect(scanById(project, undefined)?.id).toBe('s1')
    expect(previousScan(project, 's2')?.id).toBe('s1')
    expect(previousScan(project, 's1')).toBeNull()
  })
})

describe('migrateProject (v1 -> v2)', () => {
  const legacyBase = {
    schemaVersion: 1,
    id: 'legacy',
    name: 'Legacy scan',
    createdAt: '2026-05-01T00:00:00.000Z',
    updatedAt: '2026-05-02T00:00:00.000Z',
    config: CONFIG,
    aiSettings: { authMode: 'apiKey', model: 'claude-opus-4-8' }
  }

  it('wraps a populated v1 project into a single scan with computed metrics', () => {
    const migrated = migrateProject({
      ...legacyBase,
      scanState: 'reported',
      pages: [page('scanned')],
      templates: [],
      findings: [finding('a', 1), finding('b', 2)],
      pass2: []
    })
    expect(migrated.schemaVersion).toBe(2)
    expect(migrated.scans).toHaveLength(1)
    const s = migrated.scans[0]
    expect(s.scanState).toBe('reported')
    expect(s.findings).toHaveLength(2)
    expect(s.metrics).toMatchObject({ total: 2, pagesScanned: 1 })
    expect(migrated.currentScanId).toBe(s.id)
  })

  it('migrates an untouched (idle, empty) v1 project to an empty history', () => {
    const migrated = migrateProject({
      ...legacyBase,
      scanState: 'idle',
      pages: [],
      templates: [],
      findings: []
    })
    expect(migrated.scans).toEqual([])
    expect(migrated.currentScanId).toBeNull()
  })

  it('passes a v2 project through unchanged', () => {
    const v2 = {
      schemaVersion: 2,
      id: 'p',
      name: 'p',
      createdAt: legacyBase.createdAt,
      updatedAt: legacyBase.updatedAt,
      config: CONFIG,
      aiSettings: legacyBase.aiSettings,
      scans: [scan('s1', [finding('a', 1)])],
      currentScanId: 's1'
    }
    expect(migrateProject(v2)).toBe(v2)
  })
})
