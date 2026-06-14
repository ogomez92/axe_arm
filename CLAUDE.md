# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Axe-Arm is an Electron desktop app that crawls a site, runs **axe-core (WCAG 2.2 AA)** in a hidden
offscreen window, captures highlighted screenshots, and uses **Claude** (with screenshots) to
interpret and consolidate findings into a fixed external JSON report schema. Stack: Electron 42 ·
electron-vite · TypeScript · Svelte 5 · Vite 8.

## Commands

This repo uses **pnpm** (npm is disabled). Build scripts are gated — `pnpm-workspace.yaml`
`allowBuilds` must list any dependency whose postinstall needs to run (currently `electron`,
`esbuild`); add to it before installing such deps or installs fail with `ERR_PNPM_IGNORED_BUILDS`.

```bash
pnpm install
pnpm dev                       # launch app with HMR
pnpm build                     # build main + preload + renderer (out/)
pnpm typecheck                 # tsc (node config) + svelte-check (web config)
pnpm test                      # vitest unit tests
pnpm vitest run tests/dedup.test.ts          # a single test file
pnpm vitest run -t "templateSignature"       # tests matching a name
pnpm smoke                     # headless engine self-test inside real Electron (axe + screenshots)
pnpm smoke:full                # headless full pipeline: crawl → sample → dedup → persist → export
```

The two `smoke` scripts are the primary non-interactive verification — they run the real Electron
runtime (this is how to validate the scan engine without a GUI/clicking). `smoke:full` PASS proves
multi-page crawl, template sampling, element dedup, screenshot capture, and a schema-valid export.
Anything GUI-interactive or that calls Claude live must be checked manually with `pnpm dev`.

## Architecture

### Three processes, one shared contract
electron-vite builds `main`, `preload`, and `renderer` separately. **`src/shared/` is the single
source of truth** imported by all three (and by tests). Two rules make this work:
- Inside `src/shared/`, modules import each other with **relative paths** (not `@shared`), so vitest
  and both tsconfigs resolve them without electron. Main/renderer/tests use the `@shared` alias.
- `src/shared/ipc-contract.ts` defines the entire renderer↔main API: `IPC`/`EVT` channel constants,
  request/response types, and the `AxeArmApi` interface. `preload/index.ts` implements `AxeArmApi`
  on `window.api`; `main/ipc/register.ts` wires handler modules; main→renderer events go through
  `main/ipc/events.ts#broadcast`. Change the contract here first, then both ends.

### Scan pipeline (`src/main/scan/`)
`ScanController.run()` is the orchestrator: one **reused** `OffscreenScanner` (hidden
`BrowserWindow` on the `persist:scan` partition), a BFS `CrawlQueue`, and an `AbortFlag` checked
between pages and before each long await (cancel also calls `webContents.stop()`).

- **Crawl boundary** is the registrable domain (`tldts`), with a hostname fallback in
  `url-utils.ts#sameApex` so `localhost`/IPs are crawlable.
- **Template sampling**: `template.ts#templateSignature` genericizes dynamic path segments
  (`/article/{slug}`); only N representatives per signature are scanned, rest recorded as
  `skipped-template-covered`. Live per-template force/exclude overrides.
- **axe runs per-frame** (`axe-runner.ts`) with `iframes:false` — it injects `axe.source` and runs
  axe **directly in each same-apex frame** rather than relying on axe's cross-origin traversal.
  Cross-domain frames are recorded and skipped (`frame-walk.ts`).
- **Two distinct dedup levels** (don't conflate them):
  1. *Crawl-time element dedup* (`dedup.ts#findingSignature` = ruleId + volatility-stripped HTML)
     collapses the **same element repeated across pages** into one `Finding` with an `occurrences[]`
     list — so one AI call per unique issue.
  2. *Report-time consolidation* (Pass 2) groups **different** elements failing the same criterion
     **per page** into one report entry.
- **Screenshots** (`screenshot.ts`): main-frame findings get a scrolled-into-view, red-overlay,
  padded crop. Coordinates are CSS/DIP px passed straight to `capturePage({rect})` (do **not**
  multiply by devicePixelRatio — the output image is already device-scaled). Child-frame findings
  fall back to the page-context screenshot.

### AI (`src/main/ai/`)
`AnthropicClient.makeAiClient` abstracts the two auth modes behind one `structuredCall`:
- **API key** (`@anthropic-ai/sdk`): adaptive thinking + `output_config.effort:high` +
  `output_config.format.json_schema` structured outputs; cached system prompt.
- **Bedrock** (`@anthropic-ai/bedrock-sdk`): model IDs get an `anthropic.` prefix, **no structured
  outputs / no Files API** — the JSON schema is embedded in the prompt and parsed defensively.

`pass1.ts` interprets each selected finding (axe data + base64 screenshot) into structured fields;
`pass2.ts` consolidates all Pass-1 results by (page × criterion). Field provenance is **hybrid**:
deterministic seeds from `mapping.ts` (WCAG tag→criterion, impact→priority, incomplete→needsReview),
which Claude may override.

### Persistence & export (`src/main/persistence/`)
Each scan is a directory under `userData/projects/<id>/` (`project.json` + `screenshots/*.jpg`,
paths-only in JSON). `ProjectStore` writes atomically (temp file + rename). **`writeProject` must be
awaited before broadcasting `scanDone` / before any consumer reads** — otherwise the renderer reload
sees stale data (this was a real bug in `ScanController.finish`). `export.ts` assembles the external
schema (Pass-2 entries > Pass-1 enriched > raw seeds), inlines screenshots as base64 only here, and
**ajv-validates before writing** — it refuses to write an invalid file.

### Renderer (`src/renderer/`)
Svelte 5 (runes). A single reactive store `lib/stores/app.svelte.ts` holds view state and
orchestration; `App.svelte` is an inline view-router that subscribes to all `EVT` events in
`onMount`. Screenshots are **not** rendered in the dashboard (CSP blocks `file://`; a `📷` indicator
is shown instead) — they're inlined only in the exported report.

## Project conventions / gotchas
- Package is **CommonJS** (no `"type":"module"`); `svelte.config.mjs` is ESM and read by
  vite-plugin-svelte + svelte-check. Main/preload build to CJS, so `__dirname`/`require` exist.
- **TS 6**: `baseUrl` is removed — path aliases use `./`-prefixed targets in `tsconfig.*.json`.
- The SDK seam in `AnthropicClient` uses `any` deliberately (the two SDK clients have different
  generated types but the same `messages.create` shape, plus pass-through params).
- `AXE_ARM_SMOKE` env switches `main/index.ts` into smoke mode; it registers a **no-op**
  `window-all-closed` handler because destroying the offscreen scanner window would otherwise trigger
  Electron's default quit (no main window exists in smoke).
