import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { mkdir, readFile, writeFile, rename, readdir, stat } from 'node:fs/promises'
import type { ProjectFile, ProjectSummary, Scan, ScanConfig } from '@shared/models'
import type { NewProjectRequest, NewProjectResponse, ProjectSavePatch } from '@shared/ipc-contract'
import { migrateProject } from '@shared/migrate'
import { metricsOf } from '@shared/scan-metrics'
import {
  projectsRoot,
  projectDir,
  projectJsonPath,
  screenshotsDir,
  scanScreenshotsDir,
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
    schemaVersion: 2,
    id,
    name: req.name,
    createdAt: now,
    updatedAt: now,
    config: req.config,
    aiSettings: req.aiSettings,
    scans: [],
    currentScanId: null
  }
  await writeJsonAtomic(projectJsonPath(dir), project)
  return { projectId: id, dir }
}

export async function openProject(dir: string): Promise<ProjectFile> {
  const raw = await readFile(projectJsonPath(dir), 'utf8')
  return migrateProject(JSON.parse(raw))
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
    schemaVersion: 2
  }
  const updatedAt = await writeProject(merged)
  return { updatedAt }
}

/**
 * Append a fresh scan to a project (state 'scanning') and make it current.
 * Mutates the in-memory project; the caller is responsible for persisting.
 */
export function createScan(project: ProjectFile, config: ScanConfig): Scan {
  const scan: Scan = {
    id: randomUUID(),
    createdAt: nowIso(),
    config,
    scanState: 'scanning',
    pages: [],
    templates: [],
    findings: []
  }
  project.scans.push(scan)
  project.currentScanId = scan.id
  return scan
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
      const current =
        project.scans.find((sc) => sc.id === project.currentScanId) ??
        project.scans[project.scans.length - 1]
      summaries.push({
        id: project.id,
        name: project.name,
        dir,
        updatedAt: project.updatedAt,
        scanState: current?.scanState ?? 'idle',
        scanCount: project.scans.length,
        lastIssueCount: current ? metricsOf(current).total : 0
      })
    } catch {
      // Skip non-project directories / unreadable projects.
    }
  }
  summaries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
  return summaries
}

/** Persist a screenshot buffer under the scan's folder; returns the project-relative path. */
export async function saveScreenshot(
  dir: string,
  scanId: string,
  filename: string,
  data: Buffer
): Promise<string> {
  await mkdir(scanScreenshotsDir(dir, scanId), { recursive: true })
  await writeFile(screenshotPath(dir, scanId, filename), data)
  return screenshotRelPath(scanId, filename)
}

/** Read a screenshot back by its stored relative path (handles legacy flat + per-scan paths). */
export async function readScreenshot(dir: string, relPath: string): Promise<Buffer> {
  if (relPath.includes('..')) throw new Error('invalid screenshot path')
  return readFile(join(dir, relPath))
}
