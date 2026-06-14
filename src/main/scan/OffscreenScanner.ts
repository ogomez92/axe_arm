import { BrowserWindow, type WebContents } from 'electron'
import { SCAN_PARTITION, NAV_TIMEOUT_MS, SCREENSHOT_JPEG_QUALITY } from '@shared/constants'

const VIEWPORT = { width: 1366, height: 900 }

export interface LoadResult {
  ok: boolean
  error?: string
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * A single reused hidden BrowserWindow on the persistent scan partition. Loads pages,
 * waits for them to settle, and captures screenshots. All offscreen work shares cookies
 * with the interactive login window via SCAN_PARTITION.
 */
export class OffscreenScanner {
  private win: BrowserWindow | null = null

  private ensure(): WebContents {
    if (this.win && !this.win.isDestroyed()) return this.win.webContents
    this.win = new BrowserWindow({
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      show: false,
      paintWhenInitiallyHidden: true,
      webPreferences: {
        partition: SCAN_PARTITION,
        backgroundThrottling: false,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        offscreen: false
      }
    })
    this.win.webContents.setAudioMuted(true)
    return this.win.webContents
  }

  get webContents(): WebContents {
    return this.ensure()
  }

  async load(url: string, timeoutMs = NAV_TIMEOUT_MS): Promise<LoadResult> {
    const wc = this.ensure()
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('nav-timeout')), timeoutMs)
    })
    try {
      await Promise.race([wc.loadURL(url), timeout])
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (msg.includes('nav-timeout')) {
        wc.stop()
      } else if (msg.includes('ERR_ABORTED')) {
        // Client-side redirect or aborted sub-resource — continue with what loaded.
      } else {
        return { ok: false, error: msg }
      }
    } finally {
      if (timer) clearTimeout(timer)
    }
    await this.settle()
    return { ok: true }
  }

  /** Wait two animation frames + a short delay so the page has painted before capture. */
  private async settle(): Promise<void> {
    try {
      await this.webContents.executeJavaScript(
        'new Promise(function(res){requestAnimationFrame(function(){requestAnimationFrame(function(){res(true)})})})',
        true
      )
    } catch {
      /* ignore */
    }
    await delay(120)
  }

  async pageTitle(): Promise<string> {
    try {
      const t = await this.webContents.executeJavaScript('document.title', true)
      return typeof t === 'string' ? t.trim() : ''
    } catch {
      return ''
    }
  }

  async extractLinks(): Promise<string[]> {
    try {
      const result = await this.webContents.executeJavaScript(
        'Array.from(document.querySelectorAll("a[href]")).map(function(a){return a.href}).filter(Boolean)',
        true
      )
      return Array.isArray(result) ? (result as string[]) : []
    } catch {
      return []
    }
  }

  async devicePixelRatio(): Promise<number> {
    try {
      const dpr = await this.webContents.executeJavaScript('window.devicePixelRatio', true)
      return typeof dpr === 'number' && dpr > 0 ? dpr : 1
    } catch {
      return 1
    }
  }

  async captureViewport(quality = SCREENSHOT_JPEG_QUALITY): Promise<Buffer | null> {
    return this.capture(undefined, quality)
  }

  /** Capture the page (optionally a rect, in DIP/CSS pixels). Returns JPEG bytes or null. */
  async capture(rect: Rect | undefined, quality = SCREENSHOT_JPEG_QUALITY): Promise<Buffer | null> {
    try {
      const wc = this.ensure()
      const image = rect ? await wc.capturePage(rect) : await wc.capturePage()
      const size = image.getSize()
      if (size.width === 0 || size.height === 0) {
        // Retry once after a brief paint settle.
        await delay(150)
        const retry = rect ? await wc.capturePage(rect) : await wc.capturePage()
        if (retry.getSize().width === 0) return null
        return retry.toJPEG(quality)
      }
      return image.toJPEG(quality)
    } catch {
      return null
    }
  }

  stop(): void {
    if (this.win && !this.win.isDestroyed()) this.win.webContents.stop()
  }

  destroy(): void {
    if (this.win && !this.win.isDestroyed()) this.win.destroy()
    this.win = null
  }
}
