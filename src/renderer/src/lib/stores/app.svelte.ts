import type {
  Finding,
  ProjectFile,
  ProjectSummary,
  TemplateGroup,
  TemplateOverride
} from '@shared/models'
import type {
  ScanProgress,
  SettingsView,
  NewProjectRequest
} from '@shared/ipc-contract'
import type { AuthMode, ModelId } from '@shared/models'
import { api } from '../api'

export type View = 'home' | 'login' | 'scanning' | 'dashboard' | 'settings'

class AppStore {
  view = $state<View>('home')
  projectId = $state<string | null>(null)
  projectDir = $state<string | null>(null)
  project = $state<ProjectFile | null>(null)

  // live scan
  progress = $state<ScanProgress | null>(null)
  templates = $state<TemplateGroup[]>([])
  liveFindings = $state<Finding[]>([])
  scanRunning = $state(false)
  scanDoneState = $state<string | null>(null)

  // triage selection (findingId -> selected)
  selected = $state<Record<string, boolean>>({})

  // ai
  pass1Done = $state(0)
  pass1Total = $state(0)
  aiRunning = $state(false)
  aiStage = $state<'idle' | 'pass1' | 'pass2'>('idle')
  aiError = $state<string | null>(null)

  // misc
  settings = $state<SettingsView | null>(null)
  projects = $state<ProjectSummary[]>([])
  toast = $state<string | null>(null)

  // ---- live scan mutations (called from event subscriptions) ----
  setProgress(p: ScanProgress): void {
    this.progress = p
  }

  applyTemplate(t: TemplateGroup): void {
    const i = this.templates.findIndex((x) => x.signature === t.signature)
    if (i >= 0) this.templates[i] = t
    else this.templates = [...this.templates, t]
  }

  addFinding(f: Finding): void {
    this.liveFindings = [...this.liveFindings, f]
    this.selected[f.id] = true
  }

  async scanFinished(state: string): Promise<void> {
    this.scanRunning = false
    this.scanDoneState = state
    await this.reloadProject()
    this.view = 'dashboard'
  }

  // ---- actions ----
  async loadProjects(): Promise<void> {
    this.projects = await api.listProjects()
  }

  async loadSettings(): Promise<void> {
    this.settings = await api.getSettings()
  }

  async newScan(name: string, config: NewProjectRequest['config'], ai: NewProjectRequest['aiSettings']): Promise<void> {
    const { projectId, dir } = await api.newProject({ name, config, aiSettings: ai })
    this.projectId = projectId
    this.projectDir = dir
    this.project = await api.openProject(dir)
    this.resetLive()
    if (config.requireLogin) {
      this.view = 'login'
    } else {
      await this.startScan()
    }
  }

  async openExisting(summary: ProjectSummary): Promise<void> {
    this.projectId = summary.id
    this.projectDir = summary.dir
    await this.reloadProject()
    this.view = 'dashboard'
  }

  resetLive(): void {
    this.progress = null
    this.templates = []
    this.liveFindings = []
    this.scanDoneState = null
    this.aiError = null
    this.aiStage = 'idle'
  }

  async startScan(): Promise<void> {
    if (!this.projectId) return
    this.resetLive()
    this.scanRunning = true
    this.view = 'scanning'
    await api.startScan(this.projectId)
  }

  async cancelScan(): Promise<void> {
    if (this.projectId) await api.cancelScan(this.projectId)
  }

  async setTemplateOverride(signature: string, override: TemplateOverride | null): Promise<void> {
    if (!this.projectId) return
    await api.setTemplateOverride({ projectId: this.projectId, signature, override })
  }

  async reloadProject(): Promise<void> {
    if (!this.projectDir) return
    const p = await api.openProject(this.projectDir)
    this.project = p
    const sel: Record<string, boolean> = {}
    for (const f of p.findings) sel[f.id] = f.selectedForAi !== false
    this.selected = sel
  }

  selectedIds(): string[] {
    return Object.entries(this.selected)
      .filter(([, v]) => v)
      .map(([k]) => k)
  }

  toggleSelect(id: string): void {
    this.selected[id] = !this.selected[id]
  }

  setAllSelected(value: boolean): void {
    const next: Record<string, boolean> = {}
    for (const f of this.project?.findings ?? []) next[f.id] = value
    this.selected = next
  }

  async runPass1(): Promise<void> {
    if (!this.projectId) return
    const ids = this.selectedIds()
    if (ids.length === 0) {
      this.toast = 'Select at least one issue to interpret.'
      return
    }
    this.aiError = null
    this.aiRunning = true
    this.aiStage = 'pass1'
    this.pass1Done = 0
    this.pass1Total = ids.length
    await api.runPass1({ projectId: this.projectId, findingIds: ids })
  }

  async runPass2(): Promise<void> {
    if (!this.projectId) return
    this.aiError = null
    this.aiRunning = true
    this.aiStage = 'pass2'
    await api.runPass2(this.projectId)
  }

  async openLogin(): Promise<void> {
    if (this.project) await api.openLogin({ startUrl: this.project.config.startUrl })
  }

  async saveSettings(authMode: AuthMode, model: ModelId, apiKey?: string): Promise<void> {
    await api.setSettings({ authMode, model, apiKey: apiKey || undefined })
    await this.loadSettings()
    this.toast = 'Settings saved.'
  }

  async testCredentials(authMode: AuthMode, model: ModelId): Promise<string> {
    const r = await api.testCredentials({ authMode, model })
    return r.ok ? 'OK — credentials work.' : `Failed: ${r.error ?? 'unknown error'}`
  }

  async exportReport(): Promise<void> {
    if (!this.projectId) return
    const res = await api.exportReport({ projectId: this.projectId })
    if (res.ok) this.toast = `Exported ${res.bytes ?? 0} bytes to ${res.path}`
    else if (res.error !== 'cancelled') this.toast = `Export failed: ${res.error}`
  }
}

export const app = new AppStore()
