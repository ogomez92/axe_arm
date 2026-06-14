// Core domain models shared between the main and renderer processes.
// Pure types only — no Electron or Node imports.

export type AuthMode = 'apiKey' | 'bedrock'

export type ModelId = 'claude-opus-4-8' | 'claude-sonnet-4-6' | 'claude-haiku-4-5'

export type Priority = 1 | 2 | 3

export type Impact = 'critical' | 'serious' | 'moderate' | 'minor' | null

export type AxeResultType = 'violations' | 'incomplete'

export type ScanState =
  | 'idle'
  | 'logging-in'
  | 'scanning'
  | 'cancelled'
  | 'scanned'
  | 'ai-running'
  | 'reported'

export interface ScanConfig {
  startUrl: string
  /** Glob patterns (matched against full URL and pathname) that are skipped. */
  excludeGlobs: string[]
  /** Hard cap on the number of pages actually scanned. */
  maxPages: number
  /** N — representatives scanned per URL template signature. */
  samplesPerTemplate: number
  /** Whether to run the interactive pre-scan login flow. */
  requireLogin: boolean
}

export interface AiSettings {
  authMode: AuthMode
  model: ModelId
}

export type TemplateOverride = 'force-scan-all' | 'exclude'

export interface TemplateGroup {
  signature: string
  exampleUrls: string[]
  scannedCount: number
  override?: TemplateOverride
}

export type PageStatus =
  | 'queued'
  | 'scanned'
  | 'skipped-template-covered'
  | 'excluded'
  | 'error'

export interface PageRecord {
  url: string
  /** document.title (fallback to URL path); also the Pass-2 grouping key. */
  pageLabel: string
  templateSignature: string
  status: PageStatus
  error?: string
  /** Relative path to the page-context screenshot, if captured. */
  contextScreenshot?: string
  /** URLs of cross-domain frames that were recorded but not analysed. */
  externalFramesSkipped?: string[]
}

export interface Occurrence {
  url: string
  pageLabel: string
  cssTarget: string[]
  framePath?: string[]
}

export interface Finding {
  id: string
  ruleId: string
  /** Dedup signature: ruleId + normalized HTML, or ruleId + selector fallback. */
  signature: string
  impact: Impact
  resultType: AxeResultType
  help: string
  helpUrl: string
  htmlSnippet: string
  /** Seed from axe WCAG tags (e.g. "1.3.1"); may be overridden by Claude. */
  criterionNumber: string
  /** Seed from axe impact; may be overridden by Claude. */
  priority: Priority
  /** Seed from axe result type ('incomplete' => true); may be overridden by Claude. */
  needsReview: boolean
  primaryUrl: string
  primaryPageLabel: string
  cssTarget: string[]
  framePath?: string[]
  occurrences: Occurrence[]
  /** Relative path to the highlighted element screenshot. */
  elementScreenshot?: string
  selectedForAi: boolean
  pass1?: Pass1Result
}

export interface Pass1Result {
  findingId: string
  title: string
  description: string
  notes: string
  criterionNumber?: string
  priority?: Priority
  needsReview?: boolean
  model: ModelId
  createdAt: string
}

export interface Pass2Entry {
  pageLabel: string
  criterionNumber: string
  nature: string
  title: string
  description: string
  notes: string
  priority: Priority
  needsReview: boolean
  representativeFindingId: string
  memberFindingIds: string[]
}

/** Cached per-scan summary, computed at scan finish (and on migration). */
export interface ScanMetrics {
  /** Number of unique findings (after crawl-time element dedup). */
  total: number
  /** Counts split by effective priority (pass1 override wins over the axe seed). */
  byPriority: { 1: number; 2: number; 3: number }
  pagesScanned: number
  /** Number of Pass-2 consolidated entries (0 if consolidation hasn't run). */
  consolidated: number
}

/** How a scan compares to the one before it (by stable finding signature). */
export interface ScanDiff {
  previousScanId: string | null
  /** Signatures present in this scan but not the previous one. */
  added: number
  /** Signatures present in the previous scan but gone in this one. */
  resolved: number
  /** Signatures present in both. */
  persisting: number
}

/** One scan run within a project. Owns everything that used to live on ProjectFile. */
export interface Scan {
  id: string
  createdAt: string
  finishedAt?: string
  /** Snapshot of the config this scan actually ran with. */
  config: ScanConfig
  scanState: ScanState
  pages: PageRecord[]
  templates: TemplateGroup[]
  findings: Finding[]
  pass2?: Pass2Entry[]
  metrics?: ScanMetrics
}

export interface ProjectFile {
  schemaVersion: 2
  id: string
  name: string
  createdAt: string
  updatedAt: string
  /** Default / last-used config — prefills the form and is reused on re-scan. */
  config: ScanConfig
  aiSettings: AiSettings
  /** Scan history, oldest first. */
  scans: Scan[]
  /** Which scan the dashboard currently shows (null before the first scan). */
  currentScanId: string | null
}

/** Lightweight descriptor used by the project list view. */
export interface ProjectSummary {
  id: string
  name: string
  dir: string
  updatedAt: string
  /** State of the current (most recent) scan, or 'idle' if none. */
  scanState: ScanState
  scanCount: number
  /** Unique issue count of the current scan (0 if none). */
  lastIssueCount: number
}
