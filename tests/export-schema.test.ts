import { describe, it, expect } from 'vitest'
import Ajv, { type AnySchema } from 'ajv'
import addFormats from 'ajv-formats'
import { EXPORT_REPORT_JSON_SCHEMA, type ExportReport } from '@shared/report-schema'

const ajv = new Ajv({ allErrors: true })
addFormats(ajv)
const validate = ajv.compile(EXPORT_REPORT_JSON_SCHEMA as unknown as AnySchema)

const now = '2026-06-13T15:38:12.114Z'

function sampleReport(): ExportReport {
  return {
    id: '077a4ec4-1c62-4f5b-8635-bc5f5a8eac0a',
    name: 'example.com scan',
    pages: ['Home — example.com', 'About — example.com'],
    issues: [
      {
        page: 'Home — example.com',
        criterionNumber: '1.4.3',
        title: 'Insufficient contrast in footer links',
        description: 'Footer link text fails AA contrast against the background.',
        location: 'footer > a @ https://example.com/',
        screenshot: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD',
        notes: 'Raise link colour to meet a 4.5:1 ratio.',
        priority: 2,
        needsReview: false,
        id: '8c393f3d-80f2-4d02-ba9a-ac17420acd0f',
        createdAt: now,
        updatedAt: now
      },
      {
        page: 'About — example.com',
        criterionNumber: '1.1.1',
        title: 'Image missing alt text',
        description: 'Decorative-looking image has no text alternative.',
        location: 'main img @ https://example.com/about',
        notes: 'Add a meaningful alt attribute or mark decorative.',
        priority: 3,
        needsReview: true,
        id: 'b865b7d8-64ab-407f-81ca-d526514fd2b6',
        createdAt: now,
        updatedAt: now
      }
    ],
    createdAt: now,
    updatedAt: now
  }
}

describe('export schema', () => {
  it('accepts a well-formed report (with and without screenshots)', () => {
    const ok = validate(sampleReport())
    expect(validate.errors).toBeNull()
    expect(ok).toBe(true)
  })

  it('rejects an invalid priority', () => {
    const bad = sampleReport()
    // @ts-expect-error intentionally invalid for the test
    bad.issues[0].priority = 5
    expect(validate(bad)).toBe(false)
  })

  it('rejects a missing required field', () => {
    const bad = sampleReport()
    const issue: Partial<ExportReport['issues'][number]> = bad.issues[0]
    delete issue.title
    expect(validate(bad)).toBe(false)
  })

  it('rejects a non-jpeg screenshot data uri', () => {
    const bad = sampleReport()
    bad.issues[0].screenshot = 'data:image/png;base64,iVBOR'
    expect(validate(bad)).toBe(false)
  })

  it('holds report invariants: distinct pages, every issue.page listed', () => {
    const report = sampleReport()
    const distinct = new Set(report.pages)
    expect(distinct.size).toBe(report.pages.length)
    for (const issue of report.issues) {
      expect(report.pages).toContain(issue.page)
      if (issue.screenshot !== undefined) {
        expect(issue.screenshot.startsWith('data:image/jpeg;base64,')).toBe(true)
      }
    }
  })
})
