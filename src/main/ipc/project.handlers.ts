import { ipcMain, dialog } from 'electron'
import { writeFile } from 'node:fs/promises'
import {
  IPC,
  type NewProjectRequest,
  type ProjectSavePatch,
  type SetCurrentScanRequest,
  type ExportRequest,
  type ExportResponse,
  type ScreenshotRequest
} from '@shared/ipc-contract'
import { scanById } from '@shared/scan-metrics'
import * as store from '../persistence/ProjectStore'
import { buildExportReport, validateReport } from '../persistence/export'
import { projectDir } from '../persistence/paths'

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'report'
}

export function registerProjectHandlers(): void {
  ipcMain.handle(IPC.projectNew, (_e, req: NewProjectRequest) => store.createProject(req))
  ipcMain.handle(IPC.projectOpen, (_e, dir: string) => store.openProject(dir))
  ipcMain.handle(IPC.projectList, () => store.listProjects())
  ipcMain.handle(IPC.projectSave, (_e, req: ProjectSavePatch) => store.saveProject(req))

  ipcMain.handle(IPC.projectSetCurrentScan, (_e, req: SetCurrentScanRequest) =>
    store.saveProject({ projectId: req.projectId, patch: { currentScanId: req.scanId } })
  )

  ipcMain.handle(IPC.projectExport, async (_e, req: ExportRequest): Promise<ExportResponse> => {
    try {
      const project = await store.loadProject(req.projectId)
      const scan = scanById(project, req.scanId)
      let outPath = req.outPath
      if (!outPath) {
        const datePart = scan ? `-${scan.createdAt.slice(0, 10)}` : ''
        const result = await dialog.showSaveDialog({
          defaultPath: `${sanitizeFilename(project.name)}${datePart}.json`,
          filters: [{ name: 'JSON report', extensions: ['json'] }]
        })
        if (result.canceled || !result.filePath) return { ok: false, error: 'cancelled' }
        outPath = result.filePath
      }

      const report = await buildExportReport(project, req.scanId, req.includeScreenshots !== false)
      const json = JSON.stringify(report, null, 2)
      const validation = validateReport(JSON.parse(json))
      if (!validation.ok) {
        return { ok: false, error: `Export failed schema validation: ${validation.errors}` }
      }
      await writeFile(outPath, json, 'utf8')
      return { ok: true, path: outPath, bytes: Buffer.byteLength(json, 'utf8') }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  })

  ipcMain.handle(
    IPC.screenshotGet,
    async (_e, req: ScreenshotRequest): Promise<string | null> => {
      try {
        if (req.relPath.includes('..')) return null
        const buf = await store.readScreenshot(projectDir(req.projectId), req.relPath)
        return `data:image/jpeg;base64,${buf.toString('base64')}`
      } catch {
        return null
      }
    }
  )
}
