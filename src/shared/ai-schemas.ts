import type { Priority } from './models'

// Structured-output schemas for the two Claude passes. On first-party Anthropic these are
// sent via output_config.format.json_schema; on Bedrock they are embedded in the prompt and
// the response is parsed defensively.

export interface Pass1Output {
  title: string
  description: string
  notes: string
  criterionNumber?: string
  priority?: Priority
  needsReview?: boolean
}

export const PASS1_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'notes'],
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    notes: { type: 'string' },
    criterionNumber: { type: 'string' },
    priority: { type: 'integer', enum: [1, 2, 3] },
    needsReview: { type: 'boolean' }
  }
}

export interface Pass2OutputEntry {
  pageLabel: string
  criterionNumber: string
  nature: string
  title: string
  description: string
  notes: string
  priority: Priority
  needsReview: boolean
  representativeFindingId: string
  memberFindingIds: string[]
}

export interface Pass2Output {
  entries: Pass2OutputEntry[]
}

export const PASS2_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['entries'],
  properties: {
    entries: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'pageLabel',
          'criterionNumber',
          'title',
          'description',
          'notes',
          'priority',
          'needsReview',
          'representativeFindingId',
          'memberFindingIds'
        ],
        properties: {
          pageLabel: { type: 'string' },
          criterionNumber: { type: 'string' },
          nature: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          notes: { type: 'string' },
          priority: { type: 'integer', enum: [1, 2, 3] },
          needsReview: { type: 'boolean' },
          representativeFindingId: { type: 'string' },
          memberFindingIds: { type: 'array', items: { type: 'string' } }
        }
      }
    }
  }
}
