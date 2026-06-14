import { BrowserWindow } from 'electron'
import { SCAN_PARTITION } from '@shared/constants'

let loginWindow: BrowserWindow | null = null

/** Open (or refocus) a visible login window on the shared scan partition. */
export function openLoginWindow(startUrl: string): void {
  if (loginWindow && !loginWindow.isDestroyed()) {
    loginWindow.focus()
    void loginWindow.loadURL(startUrl)
    return
  }
  loginWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    show: true,
    title: 'Log in — Axe-Arm',
    webPreferences: {
      partition: SCAN_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  loginWindow.on('closed', () => {
    loginWindow = null
  })
  void loginWindow.loadURL(startUrl)
}

export function closeLoginWindow(): void {
  if (loginWindow && !loginWindow.isDestroyed()) {
    loginWindow.close()
  }
  loginWindow = null
}
