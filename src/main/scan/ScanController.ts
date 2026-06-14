import { randomUUID } from 'node:crypto'
import type {
  Finding,
  Occurrence,
  PageRecord,
  ProjectFile,
  Scan,
  TemplateGroup,
  TemplateOverride
} from '@shared/models'
import { EVT, type ScanProgress, type ScanDonePayload } from '@shared/ipc-contract'
import {
  normalizeUrl,
  registrableDomain,
  sameApex,
  matchesAnyGlob,
  pathnameOf
} from '@shared/url-utils'
import { templateSignature } from '@shared/template'
import { findingSignature } from '@shared/dedup'
import { tagToCriterion, impactToPriority, resultTypeToNeedsReview } from '@shared/mapping'
import { computeMetrics } from '@shared/scan-metrics'
import { broadcast } from '../ipc/events'
import { projectDir } from '../persistence/paths'
import { writeProject, saveScreenshot } from '../persistence/ProjectStore'
import { AbortFlag, AbortError } from '../util/abort'
import { OffscreenScanner } from './OffscreenScanner'
import { CrawlQueue } from './CrawlQueue'
import { runAxe, type AxeNode, type AxeResult } from './axe-runner'
import { captureElementScreenshot } from './screenshot'

export class ScanController {
  private abort = new AbortFlag()
  private scanner = new OffscreenScanner()
  private templates = new Map<string, TemplateGroup>()
  private overrides = new Map<string, TemplateOverride | undefined>()
  private usedLabels = new Map<string, string>()

  /** `scan` must be a member of `project.scans` (mutations are persisted via the project). */
  constructor(
    private project: ProjectFile,
    private scan: Scan
  ) {}

  requestCancel(): void {
    this.abort.request()
    this.scanner.stop()
  }

  setOverride(signature: string, override: TemplateOverride | null): void {
    this.overrides.set(signature, override ?? undefined)
    const group = this.templates.get(signature)
    if (group) group.override = override ?? undefined
  }

  async run(): Promise<void> {
    const project = this.project
    const scan = this.scan
    const dir = projectDir(project.id)
    const apex = registrableDomain(scan.config.startUrl)
    const queue = new CrawlQueue()
    const findingsBySig = new Map<string, Finding>()
    const startedAt = Date.now()

    const startUrl = normalizeUrl(scan.config.startUrl)
    if (!startUrl) {
      this.finish('error', 'Invalid start URL')
      return
    }
    queue.enqueue(startUrl)
    scan.scanState = 'scanning'

    let pagesScanned = 0
    let pagesSkipped = 0

    const emitProgress = (currentUrl: string | null): void => {
      const progress: ScanProgress = {
        pagesScanned,
        pagesSkipped,
        linksQueued: queue.size,
        issuesFound: findingsBySig.size,
        currentUrl,
        templatesDiscovered: this.templates.size,
        elapsedMs: Date.now() - startedAt
      }
      broadcast(EVT.scanProgress, progress)
    }

    try {
      while (queue.size > 0 && pagesScanned < scan.config.maxPages) {
        this.abort.checkpoint()
        const url = queue.next()
        if (url === undefined) break
        if (queue.hasVisited(url)) continue
        queue.markVisited(url)

        if (matchesAnyGlob(url, scan.config.excludeGlobs)) {
          this.recordPage(scan, { url, status: 'excluded', sig: '' })
          pagesSkipped++
          emitProgress(url)
          continue
        }
        if (!sameApex(url, scan.config.startUrl)) continue

        const sig = templateSignature(pathnameOf(url))
        const group = this.getOrCreateTemplate(scan, sig, url)
        broadcast(EVT.scanTemplate, group)

        const override = this.overrides.get(sig) ?? group.override
        if (override === 'exclude') {
          this.recordPage(scan, { url, status: 'skipped-template-covered', sig })
          pagesSkipped++
          emitProgress(url)
          continue
        }
        if (override !== 'force-scan-all' && group.scannedCount >= scan.config.samplesPerTemplate) {
          if (group.exampleUrls.length < 12 && !group.exampleUrls.includes(url)) {
            group.exampleUrls.push(url)
          }
          this.recordPage(scan, { url, status: 'skipped-template-covered', sig })
          pagesSkipped++
          emitProgress(url)
          continue
        }

        this.abort.checkpoint()
        const load = await this.scanner.load(url)
        if (!load.ok) {
          this.recordPage(scan, { url, status: 'error', sig, error: load.error })
          emitProgress(url)
          await writeProject(project)
          continue
        }

        this.abort.checkpoint()
        const title = await this.scanner.pageTitle()
        const pageLabel = this.derivePageLabel(title, url)

        const { results, externalFrames } = await runAxe(this.scanner.webContents, apex)
        this.abort.checkpoint()

        const pageIndex = scan.pages.length
        const ctxBuf = await this.scanner.captureViewport()
        const ctxRel = ctxBuf
          ? await saveScreenshot(dir, scan.id, `page-${pageIndex}.jpg`, ctxBuf)
          : undefined

        group.scannedCount++
        pagesScanned++

        const pageRecord: PageRecord = {
          url,
          pageLabel,
          templateSignature: sig,
          status: 'scanned',
          contextScreenshot: ctxRel,
          externalFramesSkipped: externalFrames.length ? externalFrames : undefined
        }
        scan.pages.push(pageRecord)
        broadcast(EVT.scanPageDone, pageRecord)

        await this.processResults(scan, dir, results, url, pageLabel, ctxRel, findingsBySig)

        const links = await this.scanner.extractLinks()
        for (const href of links) {
          const n = normalizeUrl(href, url)
          if (!n) continue
          if (sameApex(n, scan.config.startUrl) && !queue.hasVisited(n)) queue.enqueue(n)
        }

        emitProgress(url)
        await writeProject(project)
      }

      await this.finish(this.abort.isRequested ? 'cancelled' : 'scanned')
    } catch (e) {
      if (e instanceof AbortError) {
        await this.finish('cancelled')
      } else {
        await this.finish('error', e instanceof Error ? e.message : String(e))
      }
    } finally {
      this.scanner.destroy()
    }
  }

  private async processResults(
    scan: Scan,
    dir: string,
    results: AxeResult[],
    url: string,
    pageLabel: string,
    contextScreenshot: string | undefined,
    findingsBySig: Map<string, Finding>
  ): Promise<void> {
    for (const res of results) {
      for (const node of res.nodes) {
        this.abort.checkpoint()
        const sigF = findingSignature(res.ruleId, node.html, node.target)
        const framePath = res.framePath.length ? res.framePath : undefined
        const occurrence: Occurrence = { url, pageLabel, cssTarget: node.target, framePath }

        const existing = findingsBySig.get(sigF)
        if (existing) {
          existing.occurrences.push(occurrence)
          continue
        }

        const finding = this.buildFinding(res, node, url, pageLabel, sigF, occurrence)

        if (!framePath) {
          const selector = node.target.join(' ').trim()
          if (selector) {
            const buf = await captureElementScreenshot(this.scanner, selector)
            if (buf) {
              finding.elementScreenshot = await saveScreenshot(dir, scan.id, `${finding.id}.jpg`, buf)
            }
          }
        }
        if (!finding.elementScreenshot && contextScreenshot) {
          // Child-frame element or failed crop — fall back to the page context image.
          finding.elementScreenshot = contextScreenshot
        }

        findingsBySig.set(sigF, finding)
        scan.findings.push(finding)
        broadcast(EVT.scanFinding, finding)
      }
    }
  }

  private buildFinding(
    res: AxeResult,
    node: AxeNode,
    url: string,
    pageLabel: string,
    signature: string,
    occurrence: Occurrence
  ): Finding {
    return {
      id: randomUUID(),
      ruleId: res.ruleId,
      signature,
      impact: res.impact,
      resultType: res.resultType,
      help: res.help,
      helpUrl: res.helpUrl,
      htmlSnippet: node.html,
      criterionNumber: tagToCriterion(res.ruleId, res.tags),
      priority: impactToPriority(res.impact),
      needsReview: resultTypeToNeedsReview(res.resultType),
      primaryUrl: url,
      primaryPageLabel: pageLabel,
      cssTarget: node.target,
      framePath: occurrence.framePath,
      occurrences: [occurrence],
      selectedForAi: true
    }
  }

  private getOrCreateTemplate(scan: Scan, sig: string, url: string): TemplateGroup {
    let group = this.templates.get(sig)
    if (!group) {
      group = { signature: sig, exampleUrls: [url], scannedCount: 0 }
      this.templates.set(sig, group)
      scan.templates.push(group)
    } else if (group.exampleUrls.length < 12 && !group.exampleUrls.includes(url)) {
      group.exampleUrls.push(url)
    }
    return group
  }

  private derivePageLabel(title: string, url: string): string {
    const base = title || pathnameOf(url) || url
    const seen = this.usedLabels.get(base)
    if (seen && seen !== url) {
      return `${base} — ${pathnameOf(url) || url}`
    }
    this.usedLabels.set(base, url)
    return base
  }

  private recordPage(
    scan: Scan,
    opts: { url: string; status: PageRecord['status']; sig: string; error?: string }
  ): void {
    const record: PageRecord = {
      url: opts.url,
      pageLabel: pathnameOf(opts.url) || opts.url,
      templateSignature: opts.sig,
      status: opts.status,
      error: opts.error
    }
    scan.pages.push(record)
    broadcast(EVT.scanPageDone, record)
  }

  private async finish(state: ScanDonePayload['state'], error?: string): Promise<void> {
    this.scan.scanState =
      state === 'scanned' ? 'scanned' : state === 'cancelled' ? 'cancelled' : 'idle'
    this.scan.finishedAt = new Date().toISOString()
    this.scan.metrics = computeMetrics(this.scan)
    await writeProject(this.project).catch(() => undefined)
    broadcast(EVT.scanDone, { state, error })
  }
}
