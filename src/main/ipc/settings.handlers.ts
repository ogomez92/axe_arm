import { ipcMain } from 'electron'
import { IPC, type SettingsUpdate } from '@shared/ipc-contract'
import { getSettingsView, updateSettings } from '../settings/SettingsStore'

export function registerSettingsHandlers(): void {
  ipcMain.handle(IPC.settingsGet, () => getSettingsView())
  ipcMain.handle(IPC.settingsSet, async (_e, req: SettingsUpdate) => {
    await updateSettings(req)
    return { ok: true as const }
  })
}
