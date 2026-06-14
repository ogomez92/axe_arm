import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, readdir, stat } from 'node:fs/promises'
import type { ProjectFile, ProjectSummary } from '@shared/models'
import type { NewProjectRequest, NewProjectResponse, ProjectSavePatch } from '@shared/ipc-contract'
import {
  projectsRoot,
  projectDir,
  projectJsonPath,
  screenshotsDir,
  screenshotPath,
  screenshotRelPath
} from './paths'

function nowIso(): string {
  return new Date().toISOString()
}

/** Write JSON via a temp file + rename so readers never see a partial file. */
async function writeJsonAtomic(path: string, data: unknown): Promise<void> {
  const tmp = `${path}.tmp`
  await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await rename(tmp, path)
}

export async function createProject(req: NewProjectRequest): Promise<NewProjectResponse> {
  const id = randomUUID()
  const dir = projectDir(id)
  await mkdir(screenshotsDir(dir), { recursive: true })
  const now = nowIso()
  const project: ProjectFile = {
    schemaVersion: 1,
    id,
    name: req.name,
    createdAt: now,
    updatedAt: now,
    config: req.config,
    aiSettings: req.aiSettings,
    scanState: 'idle',
    pages: [],
    templates: [],
    findings: []
  }
  await writeJsonAtomic(projectJsonPath(dir), project)
  return { projectId: id, dir }
}

export async function openProject(dir: string): Promise<ProjectFile> {
  const raw = await readFile(projectJsonPath(dir), 'utf8')
  return JSON.parse(raw) as ProjectFile
}

export async function loadProject(projectId: string): Promise<ProjectFile> {
  return openProject(projectDir(projectId))
}

/** Persist a full project object (stamps updatedAt). Used by the scan/AI controllers. */
export async function writeProject(project: ProjectFile): Promise<string> {
  const updatedAt = nowIso()
  const next: ProjectFile = { ...project, updatedAt }
  const dir = projectDir(project.id)
  await mkdir(screenshotsDir(dir), { recursive: true })
  await writeJsonAtomic(projectJsonPath(dir), next)
  return updatedAt
}

/** Shallow-merge a patch over the on-disk project (IPC project:save). */
export async function saveProject(req: ProjectSavePatch): Promise<{ updatedAt: string }> {
  const existing = await loadProject(req.projectId)
  const merged: ProjectFile = {
    ...existing,
    ...req.patch,
    id: existing.id,
    schemaVersion: 1
  }
  const updatedAt = await writeProject(merged)
  return { updatedAt }
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const root = projectsRoot()
  let entries: string[]
  try {
    entries = await readdir(root)
  } catch {
    return []
  }
  const summaries: ProjectSummary[] = []
  for (const entry of entries) {
    const dir = projectDir(entry)
    try {
      const s = await stat(dir)
      if (!s.isDirectory()) continue
      const project = await openProject(dir)
      summaries.push({
        id: project.id,
        name: project.name,
        dir,
        updatedAt: project.updatedAt,
        scanState: project.scanState
      })
    } catch {
      // Skip non-project directories / unreadable projects.
    }
  }
  summaries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  return summaries
}

/** Persist a screenshot buffer; returns the project-relative path to store in findings. */
export async function saveScreenshot(
  dir: string,
  filename: string,
  data: Buffer
): Promise<string> {
  await mkdir(screenshotsDir(dir), { recursive: true })
  await writeFile(screenshotPath(dir, filename), data)
  return screenshotRelPath(filename)
}

/** Read a screenshot back (used by the export step to inline base64). */
export async function readScreenshot(dir: string, relPath: string): Promise<Buffer> {
  const filename = relPath.replace(/^screenshots[\\/]/, '')
  return readFile(screenshotPath(dir, filename))
}
