import type { OffscreenScanner } from './OffscreenScanner'
import { SCREENSHOT_PADDING_CSS_PX } from '@shared/constants'

const OVERLAY_ATTR = 'data-axe-arm-overlay'

interface ElementRect {
  x: number
  y: number
  width: number
  height: number
  vw: number
  vh: number
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * Scroll a main-frame element into view, paint a red highlight overlay, and capture a
 * padded crop around it. Returns JPEG bytes, or null if the element can't be located.
 * Coordinates are CSS/DIP pixels (what capturePage's rect expects); the resulting image
 * is rendered at the page's device pixel ratio.
 */
export async function captureElementScreenshot(
  scanner: OffscreenScanner,
  selector: string
): Promise<Buffer | null> {
  const wc = scanner.webContents
  const sel = JSON.stringify(selector)
  const rect = (await wc
    .executeJavaScript(
      `(function(){
        try {
          var el = document.querySelector(${sel});
          if(!el) return null;
          el.scrollIntoView({block:'center', inline:'center'});
          document.querySelectorAll('[${OVERLAY_ATTR}]').forEach(function(p){p.remove()});
          var r = el.getBoundingClientRect();
          if(!r || r.width<=0 || r.height<=0) return null;
          var o = document.createElement('div');
          o.setAttribute('${OVERLAY_ATTR}','1');
          o.style.cssText='position:fixed;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;border:3px solid #ff3b30;box-shadow:0 0 0 3px rgba(255,59,48,.35);pointer-events:none;z-index:2147483647';
          document.documentElement.appendChild(o);
          return {x:r.left, y:r.top, width:r.width, height:r.height, vw:window.innerWidth, vh:window.innerHeight};
        } catch(e){ return null; }
      })()`,
      true
    )
    .catch(() => null)) as ElementRect | null

  if (!rect) {
    await clearOverlay(scanner)
    return null
  }

  // Let the overlay paint before capturing.
  await delay(60)

  const pad = SCREENSHOT_PADDING_CSS_PX
  const x = Math.max(0, Math.floor(rect.x - pad))
  const y = Math.max(0, Math.floor(rect.y - pad))
  const width = Math.ceil(Math.min(rect.width + pad * 2, rect.vw - x))
  const height = Math.ceil(Math.min(rect.height + pad * 2, rect.vh - y))

  if (width <= 0 || height <= 0) {
    await clearOverlay(scanner)
    return null
  }

  const buf = await scanner.capture({ x, y, width, height })
  await clearOverlay(scanner)
  return buf
}

async function clearOverlay(scanner: OffscreenScanner): Promise<void> {
  try {
    await scanner.webContents.executeJavaScript(
      `document.querySelectorAll('[${OVERLAY_ATTR}]').forEach(function(p){p.remove()})`,
      true
    )
  } catch {
    /* ignore */
  }
}
