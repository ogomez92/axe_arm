import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { projectDir } from '../persistence/paths'

/** Read a stored screenshot (project-relative path) and return base64 JPEG, or null. */
export async function screenshotBase64(projectId: string, relPath: string): Promise<string | null> {
  try {
    const file = join(projectDir(projectId), relPath)
    const buf = await readFile(file)
    return buf.toString('base64')
  } catch {
    return null
  }
}
