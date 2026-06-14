import Anthropic from '@anthropic-ai/sdk'
import { AnthropicBedrock } from '@anthropic-ai/bedrock-sdk'
import type { AuthMode, ModelId } from '@shared/models'
import { AI_MAX_TOKENS } from '@shared/constants'

export interface AiImage {
  base64: string
}

export interface AiCallOptions {
  system: string
  userText: string
  images: AiImage[]
  jsonSchema: object
  maxTokens?: number
}

export interface AiClient {
  structuredCall<T>(opts: AiCallOptions): Promise<T>
}

export interface AiClientConfig {
  authMode: AuthMode
  model: ModelId
  apiKey?: string
}

function firstText(resp: unknown): string {
  const content = (resp as { content?: Array<{ type?: string; text?: string }> })?.content ?? []
  for (const block of content) {
    if (block?.type === 'text' && typeof block.text === 'string') return block.text
  }
  return ''
}

function parseJsonDefensively<T>(text: string): T {
  const attempt = (s: string): T | undefined => {
    try {
      return JSON.parse(s) as T
    } catch {
      return undefined
    }
  }
  let r = attempt(text)
  if (r !== undefined) return r

  const noFence = text.replace(/```(?:json)?/gi, '').trim()
  r = attempt(noFence)
  if (r !== undefined) return r

  const first = noFence.indexOf('{')
  const last = noFence.lastIndexOf('}')
  if (first >= 0 && last > first) {
    r = attempt(noFence.slice(first, last + 1))
    if (r !== undefined) return r
  }
  throw new Error('Could not parse JSON from model response')
}

/**
 * Build a Claude client for either first-party API-key auth or Amazon Bedrock. Both expose
 * the same Messages API. First-party uses structured outputs + adaptive thinking; Bedrock
 * (no structured outputs / no server-side fallbacks) embeds the schema in the prompt and
 * parses defensively.
 */
export function makeAiClient(cfg: AiClientConfig): AiClient {
  const isBedrock = cfg.authMode === 'bedrock'
  // `any` at the SDK boundary: the two clients have different generated types but the same
  // messages.create shape, and we pass pass-through params (output_config/thinking) the
  // current typings may not model yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client: any = isBedrock
    ? new AnthropicBedrock()
    : new Anthropic({ apiKey: cfg.apiKey })
  const modelId = isBedrock ? `anthropic.${cfg.model}` : cfg.model

  return {
    async structuredCall<T>(opts: AiCallOptions): Promise<T> {
      const content: unknown[] = [
        ...opts.images.map((img) => ({
          type: 'image',
          source: { type: 'base64', media_type: 'image/jpeg', data: img.base64 }
        })),
        {
          type: 'text',
          text: isBedrock
            ? `${opts.userText}\n\nReturn ONLY a single JSON object matching this JSON Schema (no markdown, no prose):\n${JSON.stringify(
                opts.jsonSchema
              )}`
            : opts.userText
        }
      ]

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const body: any = {
        model: modelId,
        max_tokens: opts.maxTokens ?? AI_MAX_TOKENS,
        system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content }]
      }

      if (!isBedrock) {
        body.thinking = { type: 'adaptive' }
        body.output_config = {
          effort: 'high',
          format: { type: 'json_schema', schema: opts.jsonSchema }
        }
      }

      const resp = await client.messages.create(body)
      return parseJsonDefensively<T>(firstText(resp))
    }
  }
}
