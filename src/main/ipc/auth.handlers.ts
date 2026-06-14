import { ipcMain } from 'electron'
import { IPC, type OpenLoginRequest } from '@shared/ipc-contract'
import { openLoginWindow, closeLoginWindow } from '../scan/auth-login'

export function registerAuthHandlers(): void {
  ipcMain.handle(IPC.authOpenLogin, (_e, req: OpenLoginRequest) => {
    openLoginWindow(req.startUrl)
    return { opened: true as const }
  })
  ipcMain.handle(IPC.authCloseLogin, () => {
    closeLoginWindow()
    return { closed: true as const }
  })
}
