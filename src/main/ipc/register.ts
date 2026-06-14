import { registerProjectHandlers } from './project.handlers'
import { registerAuthHandlers } from './auth.handlers'
import { registerScanHandlers } from './scan.handlers'
import { registerSettingsHandlers } from './settings.handlers'
import { registerAiHandlers } from './ai.handlers'

/** Registers all IPC handlers (project, auth, scan, settings, AI). */
export function registerIpc(): void {
  registerProjectHandlers()
  registerAuthHandlers()
  registerScanHandlers()
  registerSettingsHandlers()
  registerAiHandlers()
}
