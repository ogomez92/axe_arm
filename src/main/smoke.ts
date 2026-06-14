import { createServer, type Server } from 'node:http'
import { app } from 'electron'
import { OffscreenScanner } from './scan/OffscreenScanner'
import { runAxe } from './scan/axe-runner'
import { captureElementScreenshot } from './scan/screenshot'
import { createProject, loadProject, createScan } from './persistence/ProjectStore'
import { ScanController } from './scan/ScanController'
import { buildExportReport, validateReport } from './persistence/export'
import { currentScan } from '@shared/scan-metrics'

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Smoke Test Page</title></head>
<body>
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=">
  <a href="#"></a>
  <button></button>
  <p style="color:#bbbbbb;background:#cccccc">low contrast text</p>
  <input type="text">
</body></html>`

/**
 * Headless engine self-test: load a deliberately inaccessible page in the offscreen
 * scanner, run axe, and try an element screenshot. Exits 0 on success, 1 on failure.
 * Triggered by AXE_ARM_SMOKE=1.
 */
export async function runSmoke(): Promise<void> {
  const watchdog = setTimeout(() => {
    console.error('[smoke] timed out')
    app.exit(2)
  }, 30_000)

  const scanner = new OffscreenScanner()
  try {
    const url = `data:text/html;charset=utf-8,${encodeURIComponent(PAGE)}`
    const load = await scanner.load(url, 10_000)
    console.log('[smoke] load:', JSON.stringify(load))

    const title = await scanner.pageTitle()
    console.log('[smoke] title:', title)

    const { results } = await runAxe(scanner.webContents, null)
    const ruleIds = results.map((r) => r.ruleId)
    console.log('[smoke] axe findings:', results.length, ruleIds.join(', '))

    let screenshotBytes = 0
    const withNode = results.find((r) => r.nodes.length > 0)
    if (withNode) {
      const selector = withNode.nodes[0].target.join(' ').trim()
      const buf = await captureElementScreenshot(scanner, selector)
      screenshotBytes = buf?.length ?? 0
      console.log('[smoke] element screenshot bytes:', screenshotBytes, 'selector:', selector)
    }

    const viewport = await scanner.captureViewport()
    console.log('[smoke] viewport screenshot bytes:', viewport?.length ?? 0)

    const pass = results.length > 0
    console.log(`[smoke] RESULT: ${pass ? 'PASS' : 'FAIL'} (axe=${results.length}, shot=${screenshotBytes})`)
    clearTimeout(watchdog)
    scanner.destroy()
    app.exit(pass ? 0 : 1)
  } catch (e) {
    console.error('[smoke] error:', e instanceof Error ? e.stack : e)
    clearTimeout(watchdog)
    scanner.destroy()
    app.exit(1)
  }
}

function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body>${body}</body></html>`
}

function startTestServer(): Promise<{ url: string; server: Server }> {
  const server = createServer((req, res) => {
    const p = (req.url || '/').split('?')[0]
    res.setHeader('content-type', 'text/html; charset=utf-8')
    if (p === '/') {
      res.end(
        page(
          'Home',
          `<h1>Home</h1><img src="/x.png"><button></button>
           <nav><a href="/about">About</a>
           <a href="/article/the-fed-cuts-rates-1">A1</a>
           <a href="/article/markets-rally-today-2">A2</a>
           <a href="/article/oil-prices-slump-3">A3</a></nav>
           <iframe src="/frame" title=""></iframe>
           <p style="color:#bbbbbb;background:#cccccc">low contrast</p>`
        )
      )
    } else if (p === '/about') {
      res.end(page('About', `<h1>About</h1><button></button><a href="/">home</a>`))
    } else if (p.startsWith('/article/')) {
      res.end(page(`Article ${p}`, `<h1>Article</h1><img src="/x.png"><a href="/">home</a>`))
    } else if (p === '/frame') {
      res.end(page('Frame', `<img src="/x.png">`))
    } else {
      res.statusCode = 404
      res.end('not found')
    }
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      resolve({ url: `http://127.0.0.1:${port}/`, server })
    })
  })
}

/**
 * Full-pipeline self-test (no AI): local server -> crawl + template sampling + dedup ->
 * persistence -> export + schema validation. Triggered by AXE_ARM_SMOKE=full.
 */
export async function runSmokeFull(): Promise<void> {
  process.on('unhandledRejection', (e) => {
    console.error('[smoke-full] unhandledRejection:', e)
    app.exit(3)
  })
  console.log('[smoke-full] starting')
  const watchdog = setTimeout(() => {
    console.error('[smoke-full] timed out')
    app.exit(2)
  }, 90_000)

  const { url, server } = await startTestServer()
  console.log('[smoke-full] server at', url)
  try {
    const { projectId } = await createProject({
      name: 'Smoke Full',
      config: {
        startUrl: url,
        excludeGlobs: [],
        maxPages: 10,
        samplesPerTemplate: 2,
        requireLogin: false
      },
      aiSettings: { authMode: 'apiKey', model: 'claude-opus-4-8' }
    })

    const project = await loadProject(projectId)
    const scan = createScan(project, project.config)
    await new ScanController(project, scan).run()

    const after = await loadProject(projectId)
    const afterScan = currentScan(after)
    if (!afterScan) throw new Error('no scan persisted')
    const scanned = afterScan.pages.filter((p) => p.status === 'scanned').length
    const skipped = afterScan.pages.filter((p) => p.status === 'skipped-template-covered').length
    const withScreens = afterScan.findings.filter((f) => f.elementScreenshot).length
    const maxOcc = Math.max(0, ...afterScan.findings.map((f) => f.occurrences.length))
    console.log(
      `[smoke-full] scans=${after.scans.length} scanned=${scanned} skipped=${skipped} ` +
        `findings=${afterScan.findings.length} ` +
        `templates=[${afterScan.templates.map((t) => `${t.signature}:${t.scannedCount}`).join(', ')}] ` +
        `screenshots=${withScreens} maxOccurrences=${maxOcc} ` +
        `metrics=${JSON.stringify(afterScan.metrics)}`
    )
    console.log(
      `[smoke-full] pages=${afterScan.pages.map((p) => `${p.status}(${p.templateSignature})`).join(', ')}`
    )

    const report = await buildExportReport(after, undefined, true)
    const validation = validateReport(JSON.parse(JSON.stringify(report)))
    console.log(
      `[smoke-full] export issues=${report.issues.length} pages=${report.pages.length} ` +
        `valid=${validation.ok} ${validation.errors}`
    )

    const pass =
      scanned >= 2 &&
      afterScan.findings.length > 0 &&
      maxOcc >= 2 && // dedup collapsed a repeated element
      report.issues.length > 0 &&
      validation.ok
    console.log(`[smoke-full] RESULT: ${pass ? 'PASS' : 'FAIL'}`)
    clearTimeout(watchdog)
    server.close()
    app.exit(pass ? 0 : 1)
  } catch (e) {
    console.error('[smoke-full] error:', e instanceof Error ? e.stack : e)
    clearTimeout(watchdog)
    server.close()
    app.exit(1)
  }
}
