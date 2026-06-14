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

export function screenshotPath(dir: string, filename: string): string {
  return join(screenshotsDir(dir), filename)
}

/** Relative path stored inside the project file for a screenshot. */
export function screenshotRelPath(filename: string): string {
  return `screenshots/${filename}`
}
