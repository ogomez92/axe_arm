import type { Priority } from './models'

// The fixed external export schema. The app must emit exactly this shape.

export interface ExportIssue {
  page: string
  criterionNumber: string
  title: string
  description: string
  location: string
  /** data:image/jpeg;base64,... — present only when a screenshot was captured. */
  screenshot?: string
  notes: string
  priority: Priority
  needsReview: boolean
  id: string
  createdAt: string
  updatedAt: string
}

export interface ExportReport {
  id: string
  name: string
  pages: string[]
  issues: ExportIssue[]
  createdAt: string
  updatedAt: string
}

/** JSON Schema used by ajv to validate an export before it is written to disk. */
export const EXPORT_REPORT_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'name', 'pages', 'issues', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', minLength: 1 },
    name: { type: 'string' },
    pages: { type: 'array', items: { type: 'string' } },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [
          'page',
          'criterionNumber',
          'title',
          'description',
          'location',
          'notes',
          'priority',
          'needsReview',
          'id',
          'createdAt',
          'updatedAt'
        ],
        properties: {
          page: { type: 'string' },
          criterionNumber: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          location: { type: 'string' },
          screenshot: { type: 'string', pattern: '^data:image/jpeg;base64,' },
          notes: { type: 'string' },
          priority: { type: 'integer', enum: [1, 2, 3] },
          needsReview: { type: 'boolean' },
          id: { type: 'string', minLength: 1 },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' }
        }
      }
    }
  }
}
