import { ipcMain } from 'electron'
import {
  IPC,
  EVT,
  type RunPass1Request,
  type RunPass2Request,
  type TestCredentialsRequest,
  type TestCredentialsResponse
} from '@shared/ipc-contract'
import type { AuthMode, ModelId } from '@shared/models'
import { scanById } from '@shared/scan-metrics'
import { loadProject, writeProject } from '../persistence/ProjectStore'
import { getApiKey } from '../settings/SettingsStore'
import { makeAiClient, type AiClient } from '../ai/AnthropicClient'
import { runPass1 } from '../ai/pass1'
import { runPass2 } from '../ai/pass2'
import { broadcast } from './events'

async function clientFor(authMode: AuthMode, model: ModelId): Promise<AiClient> {
  const apiKey = authMode === 'apiKey' ? await getApiKey() : undefined
  return makeAiClient({ authMode, model, apiKey })
}

export function registerAiHandlers(): void {
  ipcMain.handle(IPC.aiRunPass1, async (_e, req: RunPass1Request) => {
    const project = await loadProject(req.projectId)
    const scan = scanById(project, req.scanId)
    if (!scan) return { started: true as const }
    const client = await clientFor(project.aiSettings.authMode, project.aiSettings.model)
    scan.scanState = 'ai-running'
    await writeProject(project)
    void runPass1(project, scan, req.findingIds, client)
    return { started: true as const }
  })

  ipcMain.handle(IPC.aiRunPass2, async (_e, req: RunPass2Request) => {
    const project = await loadProject(req.projectId)
    const scan = scanById(project, req.scanId)
    if (!scan) return { started: true as const }
    const client = await clientFor(project.aiSettings.authMode, project.aiSettings.model)
    void runPass2(project, scan, client).catch((err) =>
      broadcast(EVT.aiError, {
        stage: 'pass2',
        message: err instanceof Error ? err.message : String(err)
      })
    )
    return { started: true as const }
  })

  ipcMain.handle(
    IPC.aiTestCredentials,
    async (_e, req: TestCredentialsRequest): Promise<TestCredentialsResponse> => {
      try {
        const apiKey = req.authMode === 'apiKey' ? await getApiKey() : undefined
        const client = makeAiClient({ authMode: req.authMode, model: req.model, apiKey })
        await client.structuredCall({
          system: 'Connectivity check.',
          userText: 'Reply with {"ok": true}.',
          images: [],
          jsonSchema: {
            type: 'object',
            additionalProperties: false,
            required: ['ok'],
            properties: { ok: { type: 'boolean' } }
          },
          maxTokens: 64
        })
        return { ok: true }
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) }
      }
    }
  )
}
