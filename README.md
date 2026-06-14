# Axe-Arm

An Electron desktop app that crawls a website, runs **axe-core against WCAG 2.2 AA**, captures
highlighted screenshots, lets you triage findings, then uses **Claude (with screenshots)** to
interpret and consolidate them into a report matching a fixed external JSON schema.

- **Stack:** Electron 42 · electron-vite · TypeScript · Svelte 5 (renderer) · Vite 8
- **Scan engine:** Electron-native — a hidden offscreen `BrowserWindow`, axe injected via
  `webContents.executeJavaScript`, screenshots via `capturePage`. No Playwright/Puppeteer.
- **AI:** Anthropic API key **or** Amazon Bedrock, default model `claude-opus-4-8`.

## Getting started

```bash
pnpm install
pnpm dev          # launch the app with HMR
```

Build / quality:

```bash
pnpm build        # build main + preload + renderer
pnpm typecheck    # tsc (node) + svelte-check (web)
pnpm test         # vitest unit tests (pure logic + export schema)
```

## How it works

1. **New scan** — set a start URL, exclude globs, max pages, samples-per-template, auth mode/model.
2. **Login (optional)** — a visible window opens on a persistent session partition
   (`persist:scan`); log in by hand. The offscreen scanner reuses that session.
3. **Scan** — crawls the **same registrable domain** (eTLD+1; falls back to hostname for
   localhost/IPs), samples N representatives per URL **template** (`/article/{slug}`), runs axe on
   the main frame + same-apex iframes (cross-domain frames skipped), captures a highlighted crop per
   unique finding, and **collapses repeated elements** (same footer link across pages → one finding
   with an occurrences list). Live progress; **cancel** keeps partial results.
4. **Dashboard / triage** — select/deselect findings.
5. **Interpret (Pass 1)** — each selected finding goes to Claude with its screenshot → structured
   `{title, description, notes, optional criterion/priority/needsReview override}`.
6. **Consolidate (Pass 2)** — Claude groups all interpreted findings by (page × criterion) into one
   entry per group describing *where* the failures occur, with worst-case priority.
7. **Export** — emits the exact external schema (`{id, name, pages[], issues[], …}`) with
   screenshots inlined as `data:image/jpeg;base64,…`, validated by ajv before writing.

Projects are stored per-scan under `userData/projects/<id>/` (`project.json` + `screenshots/*.jpg`).

## Settings

- **API key** is stored encrypted via Electron `safeStorage` (never in the project file).
- **Bedrock** uses your AWS environment credentials (`AWS_REGION`, `AWS_ACCESS_KEY_ID`, …) and the
  `anthropic.`-prefixed model IDs; structured outputs aren't available there, so the schema is
  embedded in the prompt and the JSON is parsed defensively.

## Verification

Automated, headless engine + pipeline self-tests run the real Electron runtime:

```bash
pnpm smoke        # offscreen load → axe injection → element/viewport screenshot
pnpm smoke:full   # local server → crawl + template sampling + dedup → persist → export (schema-valid)
```

`pnpm smoke:full` PASS confirms: multi-page crawl, template sampling (`scanned=4 skipped=1`),
element dedup (`maxOccurrences>=2`), screenshot capture, and a schema-valid export.

### Interactive checks (need a display + a real API key)

The smokes cover everything except GUI interaction and live Claude calls. To finish E2E manually:
log in via the login window against a paywalled/auth site; run a scan and **cancel** mid-run to see
partial results; in **Settings** add an API key and **Test credentials**; on the dashboard run
**Interpret selected** then **Consolidate**; **Export report** and confirm the JSON matches the
schema and screenshots are inlined.

## Known simplifications

- **Dashboard thumbnails:** findings show a `📷` indicator rather than the inline image; the actual
  screenshots are written to disk and inlined in the exported report. (Serving them in-UI would need
  a custom protocol; deferred.)
- **Child-frame screenshots:** the highlighted element crop is captured for main-frame findings; for
  same-apex *child-frame* findings the page-context screenshot is used as a fallback (precise
  cross-frame coordinate mapping is not implemented).
- **Crawl is sequential** (one reused offscreen window) for clean cancellation; concurrency is a
  possible future option.

## Layout

- `src/shared/` — types, IPC contract, axe→schema mapping, template/dedup/url pure logic (unit-tested).
- `src/main/scan/` — `ScanController`, `OffscreenScanner`, `axe-runner`, `frame-walk`, `screenshot`.
- `src/main/ai/` — `AnthropicClient` (API-key vs Bedrock), `pass1`, `pass2`, system prompt.
- `src/main/persistence/` — `ProjectStore`, `export` (ajv-validated).
- `src/renderer/` — Svelte 5 UI (routes, components, reactive store).
