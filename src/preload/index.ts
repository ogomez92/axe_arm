import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, EVT, type AxeArmApi, type Unsubscribe } from '@shared/ipc-contract'

function subscribe<T>(channel: string, cb: (payload: T) => void): Unsubscribe {
  const listener = (_event: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: AxeArmApi = {
  // project
  newProject: (req) => ipcRenderer.invoke(IPC.projectNew, req),
  openProject: (dir) => ipcRenderer.invoke(IPC.projectOpen, dir),
  listProjects: () => ipcRenderer.invoke(IPC.projectList),
  saveProject: (req) => ipcRenderer.invoke(IPC.projectSave, req),
  setCurrentScan: (req) => ipcRenderer.invoke(IPC.projectSetCurrentScan, req),
  exportReport: (req) => ipcRenderer.invoke(IPC.projectExport, req),
  getScreenshot: (req) => ipcRenderer.invoke(IPC.screenshotGet, req),
  // auth
  openLogin: (req) => ipcRenderer.invoke(IPC.authOpenLogin, req),
  closeLogin: () => ipcRenderer.invoke(IPC.authCloseLogin),
  // scan
  startScan: (projectId) => ipcRenderer.invoke(IPC.scanStart, projectId),
  cancelScan: (projectId) => ipcRenderer.invoke(IPC.scanCancel, projectId),
  setTemplateOverride: (req) => ipcRenderer.invoke(IPC.scanTemplateOverride, req),
  // ai
  runPass1: (req) => ipcRenderer.invoke(IPC.aiRunPass1, req),
  runPass2: (req) => ipcRenderer.invoke(IPC.aiRunPass2, req),
  testCredentials: (req) => ipcRenderer.invoke(IPC.aiTestCredentials, req),
  // settings
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  setSettings: (req) => ipcRenderer.invoke(IPC.settingsSet, req),
  // events
  onScanProgress: (cb) => subscribe(EVT.scanProgress, cb),
  onScanTemplate: (cb) => subscribe(EVT.scanTemplate, cb),
  onScanFinding: (cb) => subscribe(EVT.scanFinding, cb),
  onScanPageDone: (cb) => subscribe(EVT.scanPageDone, cb),
  onScanDone: (cb) => subscribe(EVT.scanDone, cb),
  onAiPass1Progress: (cb) => subscribe(EVT.aiPass1Progress, cb),
  onAiPass1Done: (cb) => subscribe(EVT.aiPass1Done, cb),
  onAiPass2Done: (cb) => subscribe(EVT.aiPass2Done, cb),
  onAiError: (cb) => subscribe(EVT.aiError, cb)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Failed to expose preload API', error)
  }
} else {
  ;(globalThis as Record<string, unknown>).api = api
}
