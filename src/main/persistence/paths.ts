import { app } from 'electron'
import { join } from 'path'

/** Root directory holding all scan projects. */
export function projectsRoot(): string {
  return join(app.getPath('userData'), 'projects')
}

export function projectDir(projectId: string): string {
  return join(projectsRoot(), projectId)
}

export function projectJsonPath(dir: string): string {
  return join(dir, 'project.json')
}

export function screenshotsDir(dir: string): string {
  return join(dir, 'screenshots')
}

/** Per-scan screenshot directory so re-scans never overwrite earlier images. */
export function scanScreenshotsDir(dir: string, scanId: string): string {
  return join(screenshotsDir(dir), scanId)
}

export function screenshotPath(dir: string, scanId: string, filename: string): string {
  return join(scanScreenshotsDir(dir, scanId), filename)
}

/** Relative path stored inside the project file for a screenshot. */
export function screenshotRelPath(scanId: string, filename: string): string {
  return `screenshots/${scanId}/${filename}`
}
