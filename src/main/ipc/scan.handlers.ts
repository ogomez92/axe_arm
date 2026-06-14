import { ipcMain } from 'electron'
import { IPC, type TemplateOverrideRequest } from '@shared/ipc-contract'
import { currentScan } from '@shared/scan-metrics'
import { loadProject, writeProject, createScan } from '../persistence/ProjectStore'
import { ScanController } from '../scan/ScanController'

const active = new Map<string, ScanController>()

export function registerScanHandlers(): void {
  ipcMain.handle(IPC.scanStart, async (_e, projectId: string) => {
    if (active.has(projectId)) return { started: true as const }
    const project = await loadProject(projectId)
    // Each start appends a fresh scan to history (reusing the project's saved config).
    const scan = createScan(project, project.config)
    await writeProject(project)
    const controller = new ScanController(project, scan)
    active.set(projectId, controller)
    void controller.run().finally(() => active.delete(projectId))
    return { started: true as const }
  })

  ipcMain.handle(IPC.scanCancel, async (_e, projectId: string) => {
    active.get(projectId)?.requestCancel()
    return { cancelRequested: true as const }
  })

  ipcMain.handle(IPC.scanTemplateOverride, async (_e, req: TemplateOverrideRequest) => {
    const controller = active.get(req.projectId)
    if (controller) {
      controller.setOverride(req.signature, req.override)
    } else {
      const project = await loadProject(req.projectId)
      const scan = currentScan(project)
      const group = scan?.templates.find((t) => t.signature === req.signature)
      if (group) {
        group.override = req.override ?? undefined
        await writeProject(project)
      }
    }
    return { ok: true as const }
  })
}
