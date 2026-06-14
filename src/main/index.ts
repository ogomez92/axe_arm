import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { registerIpc } from './ipc/register'
import { runSmoke, runSmokeFull } from './smoke'

const SMOKE = process.env.AXE_ARM_SMOKE
if (SMOKE) app.disableHardwareAcceleration()

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    show: false,
    autoHideMenuBar: true,
    title: 'Axe-Arm',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  win.on('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  if (SMOKE) {
    void (SMOKE === 'full' ? runSmokeFull() : runSmoke())
    return
  }

  registerIpc()

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

if (SMOKE) {
  // Keep the app alive while the offscreen scanner window is created/destroyed;
  // the smoke routine controls process exit via app.exit().
  app.on('window-all-closed', () => {})
} else {
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
