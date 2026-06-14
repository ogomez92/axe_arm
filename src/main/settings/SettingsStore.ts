import { app, safeStorage } from 'electron'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { readFile, writeFile, rm } from 'node:fs/promises'
import type { AiSettings, AuthMode, ModelId } from '@shared/models'
import type { SettingsUpdate, SettingsView } from '@shared/ipc-contract'
import { DEFAULT_MODEL } from '@shared/constants'

interface StoredSettings {
  authMode: AuthMode
  model: ModelId
}

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}
function credentialPath(): string {
  return join(app.getPath('userData'), 'anthropic.cred')
}

async function readStored(): Promise<StoredSettings> {
  try {
    const raw = await readFile(settingsPath(), 'utf8')
    const parsed = JSON.parse(raw) as Partial<StoredSettings>
    return {
      authMode: parsed.authMode === 'bedrock' ? 'bedrock' : 'apiKey',
      model: parsed.model ?? DEFAULT_MODEL
    }
  } catch {
    return { authMode: 'apiKey', model: DEFAULT_MODEL }
  }
}

async function writeStored(s: StoredSettings): Promise<void> {
  await writeFile(settingsPath(), JSON.stringify(s, null, 2), 'utf8')
}

export async function getAiSettings(): Promise<AiSettings> {
  return readStored()
}

export async function getSettingsView(): Promise<SettingsView> {
  const s = await readStored()
  return { authMode: s.authMode, model: s.model, hasApiKey: existsSync(credentialPath()) }
}

export async function updateSettings(req: SettingsUpdate): Promise<void> {
  const s = await readStored()
  if (req.authMode) s.authMode = req.authMode
  if (req.model) s.model = req.model
  await writeStored(s)

  if (req.apiKey !== undefined) {
    if (req.apiKey === '') {
      await rm(credentialPath(), { force: true })
    } else {
      await writeApiKey(req.apiKey)
    }
  }
}

async function writeApiKey(key: string): Promise<void> {
  let payload: Buffer
  if (safeStorage.isEncryptionAvailable()) {
    payload = Buffer.concat([Buffer.from([1]), safeStorage.encryptString(key)])
  } else {
    payload = Buffer.concat([Buffer.from([0]), Buffer.from(key, 'utf8')])
  }
  await writeFile(credentialPath(), payload)
}

export async function getApiKey(): Promise<string | undefined> {
  try {
    const buf = await readFile(credentialPath())
    if (buf.length < 2) return undefined
    const flag = buf[0]
    const body = buf.subarray(1)
    if (flag === 1) return safeStorage.decryptString(body)
    return body.toString('utf8')
  } catch {
    return undefined
  }
}
