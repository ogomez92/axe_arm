import type {
  AiSettings,
  AuthMode,
  Finding,
  ModelId,
  PageRecord,
  Pass2Entry,
  ProjectFile,
  ProjectSummary,
  ScanConfig,
  TemplateGroup,
  TemplateOverride
} from './models'

// Single source of truth for the renderer <-> main contract.

/** Invoke (request/response) channel names. */
export const IPC = {
  projectNew: 'project:new',
  projectOpen: 'project:open',
  projectList: 'project:list',
  projectSave: 'project:save',
  projectSetCurrentScan: 'project:setCurrentScan',
  projectExport: 'project:export',
  screenshotGet: 'screenshot:get',
  authOpenLogin: 'auth:openLogin',
  authCloseLogin: 'auth:closeLogin',
  scanStart: 'scan:start',
  scanCancel: 'scan:cancel',
  scanTemplateOverride: 'scan:templateOverride',
  aiRunPass1: 'ai:runPass1',
  aiRunPass2: 'ai:runPass2',
  aiTestCredentials: 'ai:testCredentials',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set'
} as const

/** Event (main -> renderer) channel names. */
export const EVT = {
  scanProgress: 'scan:progress',
  scanTemplate: 'scan:template',
  scanFinding: 'scan:finding',
  scanPageDone: 'scan:pageDone',
  scanDone: 'scan:done',
  aiPass1Progress: 'ai:pass1Progress',
  aiPass1Done: 'ai:pass1Done',
  aiPass2Done: 'ai:pass2Done',
  aiError: 'ai:error'
} as const

// ---- Request / response payloads ----

export interface NewProjectRequest {
  name: string
  config: ScanConfig
  aiSettings: AiSettings
}
export interface NewProjectResponse {
  projectId: string
  dir: string
}

export interface ProjectSavePatch {
  /** A partial ProjectFile; merged over the on-disk project (shallow at top level). */
  projectId: string
  patch: Partial<Omit<ProjectFile, 'id' | 'schemaVersion'>>
}

export interface SetCurrentScanRequest {
  projectId: string
  scanId: string
}

export interface ExportRequest {
  projectId: string
  /** Which scan to export; defaults to the project's current scan. */
  scanId?: string
  /** Optional explicit path; when omitted the main process shows a save dialog. */
  outPath?: string
  includeScreenshots?: boolean
}
export interface ExportResponse {
  ok: boolean
  path?: string
  bytes?: number
  error?: string
}

export interface ScreenshotRequest {
  projectId: string
  /** Relative screenshot path stored on a finding (e.g. "screenshots/<id>.jpg"). */
  relPath: string
}

export interface OpenLoginRequest {
  startUrl: string
}

export interface TemplateOverrideRequest {
  projectId: string
  signature: string
  override: TemplateOverride | null
}

export interface RunPass1Request {
  projectId: string
  /** Which scan's findings to interpret; defaults to the current scan. */
  scanId?: string
  findingIds: string[]
}

export interface RunPass2Request {
  projectId: string
  /** Which scan to consolidate; defaults to the current scan. */
  scanId?: string
}

export interface TestCredentialsRequest {
  authMode: AuthMode
  model: ModelId
}
export interface TestCredentialsResponse {
  ok: boolean
  error?: string
}

export interface SettingsView {
  authMode: AuthMode
  model: ModelId
  hasApiKey: boolean
}
export interface SettingsUpdate {
  authMode?: AuthMode
  model?: ModelId
  apiKey?: string
}

// ---- Event payloads ----

export interface ScanProgress {
  pagesScanned: number
  pagesSkipped: number
  linksQueued: number
  issuesFound: number
  currentUrl: string | null
  templatesDiscovered: number
  elapsedMs: number
}

export interface ScanDonePayload {
  state: 'scanned' | 'cancelled' | 'error'
  error?: string
}

export interface AiPass1Progress {
  done: number
  total: number
  lastFindingId?: string
  error?: string
}

export interface AiPass1Done {
  count: number
}

export interface AiPass2Done {
  entries: Pass2Entry[]
}

export interface AiErrorPayload {
  stage: 'pass1' | 'pass2'
  findingId?: string
  message: string
}

/** Unsubscribe function returned by every event subscription. */
export type Unsubscribe = () => void

/** The API surface exposed on `window.api` by the preload bridge. */
export interface AxeArmApi {
  // project
  newProject(req: NewProjectRequest): Promise<NewProjectResponse>
  openProject(dir: string): Promise<ProjectFile>
  listProjects(): Promise<ProjectSummary[]>
  saveProject(req: ProjectSavePatch): Promise<{ updatedAt: string }>
  /** Switch which scan the dashboard shows (persists currentScanId). */
  setCurrentScan(req: SetCurrentScanRequest): Promise<{ updatedAt: string }>
  exportReport(req: ExportRequest): Promise<ExportResponse>
  /** Read a stored screenshot back as a `data:image/jpeg;base64,…` URI (null if missing). */
  getScreenshot(req: ScreenshotRequest): Promise<string | null>
  // auth
  openLogin(req: OpenLoginRequest): Promise<{ opened: true }>
  closeLogin(): Promise<{ closed: true }>
  // scan
  startScan(projectId: string): Promise<{ started: true }>
  cancelScan(projectId: string): Promise<{ cancelRequested: true }>
  setTemplateOverride(req: TemplateOverrideRequest): Promise<{ ok: true }>
  // ai
  runPass1(req: RunPass1Request): Promise<{ started: true }>
  runPass2(req: RunPass2Request): Promise<{ started: true }>
  testCredentials(req: TestCredentialsRequest): Promise<TestCredentialsResponse>
  // settings
  getSettings(): Promise<SettingsView>
  setSettings(req: SettingsUpdate): Promise<{ ok: true }>
  // events
  onScanProgress(cb: (p: ScanProgress) => void): Unsubscribe
  onScanTemplate(cb: (t: TemplateGroup) => void): Unsubscribe
  onScanFinding(cb: (f: Finding) => void): Unsubscribe
  onScanPageDone(cb: (p: PageRecord) => void): Unsubscribe
  onScanDone(cb: (d: ScanDonePayload) => void): Unsubscribe
  onAiPass1Progress(cb: (p: AiPass1Progress) => void): Unsubscribe
  onAiPass1Done(cb: (d: AiPass1Done) => void): Unsubscribe
  onAiPass2Done(cb: (d: AiPass2Done) => void): Unsubscribe
  onAiError(cb: (e: AiErrorPayload) => void): Unsubscribe
}
