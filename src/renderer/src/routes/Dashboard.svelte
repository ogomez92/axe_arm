<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import { metricsOf } from '@shared/scan-metrics'
  import type { Scan } from '@shared/models'
  import FindingCard from '../lib/components/FindingCard.svelte'
  import ScreenshotThumb from '../lib/components/ScreenshotThumb.svelte'
  import ProgressBar from '../lib/components/ProgressBar.svelte'

  const project = $derived(app.project)
  const scan = $derived(app.activeScan)
  const diff = $derived(app.activeDiff)
  const findings = $derived(scan?.findings ?? [])
  const findingById = $derived(new Map(findings.map((f) => [f.id, f] as const)))
  const interpreted = $derived(findings.filter((f) => f.pass1).length)
  const selectedCount = $derived(app.selectedIds().length)
  const scannedPages = $derived((scan?.pages ?? []).filter((p) => p.status === 'scanned').length)
  const pass2 = $derived(scan?.pass2 ?? [])
  // Newest scan first in the picker.
  const scansDesc = $derived([...(project?.scans ?? [])].reverse())

  function scanLabel(s: Scan, displayIndex: number): string {
    const when = new Date(s.createdAt).toLocaleString()
    return `Scan ${displayIndex} · ${when} · ${metricsOf(s).total} issues`
  }

  function onPickScan(e: Event): void {
    const id = (e.currentTarget as HTMLSelectElement).value
    if (id && id !== scan?.id) void app.switchScan(id)
  }
</script>

<section>
  <div class="head">
    <div>
      <h2>{project?.name ?? 'Dashboard'}</h2>
      {#if scan}
        <p class="muted">
          {findings.length} unique issues · {scannedPages} pages scanned · state: {scan.scanState}
          {#if app.scanDoneState === 'cancelled'} · (scan cancelled — partial results){/if}
        </p>
      {:else}
        <p class="muted">No scans yet for this project.</p>
      {/if}
    </div>
    <div class="head-actions">
      {#if (project?.scans.length ?? 0) > 1}
        <button onclick={() => (app.view = 'trends')}>📈 Trends</button>
      {/if}
      <button onclick={() => app.openRescan()}>Re-scan</button>
      <button onclick={() => (app.view = 'home')}>New project</button>
      <button class="primary" disabled={!scan} onclick={() => app.exportReport()}>Export report</button>
    </div>
  </div>

  {#if (project?.scans.length ?? 0) > 0}
    <div class="scanbar">
      <label class="scanpick">
        Scan
        <select value={scan?.id ?? ''} onchange={onPickScan}>
          {#each scansDesc as s, i (s.id)}
            <option value={s.id}>{scanLabel(s, scansDesc.length - i)}</option>
          {/each}
        </select>
      </label>
      {#if diff && diff.previousScanId}
        {@const net = diff.added - diff.resolved}
        <span class="delta" class:up={net > 0} class:down={net < 0}>
          {net > 0 ? '▲' : net < 0 ? '▼' : '■'}
          {net > 0 ? '+' : ''}{net} vs previous
        </span>
        <span class="delta-detail">
          <span class="added">+{diff.added} new</span>
          · <span class="resolved">−{diff.resolved} resolved</span>
          · <span class="persisting">{diff.persisting} persisting</span>
        </span>
      {/if}
    </div>
  {/if}

  {#if scan}
    <div class="ai">
      <div class="ai-row">
        <button
          class="primary"
          disabled={app.aiRunning || selectedCount === 0}
          onclick={() => app.runPass1()}>Interpret selected ({selectedCount})</button
        >
        <button disabled={app.aiRunning || interpreted === 0} onclick={() => app.runPass2()}>
          Consolidate ({interpreted} interpreted)
        </button>
        {#if app.aiStage === 'pass1'}
          <div class="bar"><ProgressBar value={app.pass1Done} max={app.pass1Total} label="Pass 1" /></div>
        {:else if app.aiStage === 'pass2'}
          <span class="muted">Consolidating…</span>
        {/if}
      </div>
      {#if app.aiError}<p class="error">AI error: {app.aiError}</p>{/if}
    </div>

    {#if pass2.length > 0}
      <h3>Consolidated report ({pass2.length})</h3>
      <div class="entries">
        {#each pass2 as e (e.representativeFindingId + e.criterionNumber)}
          <div class="entry">
            <div class="erow">
              <strong>{e.title}</strong>
              <span class="crit">WCAG {e.criterionNumber}</span>
              <span class="prio p{e.priority}">P{e.priority}</span>
              {#if e.needsReview}<span class="review">needs review</span>{/if}
              {#if findingById.get(e.representativeFindingId)?.elementScreenshot}
                <ScreenshotThumb
                  projectId={app.projectId}
                  relPath={findingById.get(e.representativeFindingId)!.elementScreenshot!}
                  label={`${e.title} · ${e.pageLabel}`}
                />
              {/if}
            </div>
            <p class="muted small">{e.pageLabel} · {e.memberFindingIds.length} findings</p>
            <p>{e.description}</p>
            {#if e.notes}<p class="notes">{e.notes}</p>{/if}
          </div>
        {/each}
      </div>
    {/if}

    <div class="findings-head">
      <h3>Issues</h3>
      <div class="sel">
        <button onclick={() => app.setAllSelected(true)}>Select all</button>
        <button onclick={() => app.setAllSelected(false)}>Select none</button>
      </div>
    </div>

    {#each findings as f (f.id)}
      <FindingCard
        finding={f}
        selected={!!app.selected[f.id]}
        onToggle={(id) => app.toggleSelect(id)}
        projectId={app.projectId}
      />
    {/each}
    {#if findings.length === 0}
      <p class="muted">No issues found.</p>
    {/if}
  {:else}
    <p class="muted">Run a scan to populate this project.</p>
    <button class="primary" onclick={() => app.openRescan()}>Run scan</button>
  {/if}
</section>

<style>
  .head {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
  }
  h2 {
    margin: 0;
  }
  h3 {
    margin: 1.5rem 0 0.5rem;
  }
  .head-actions {
    margin-left: auto;
    display: flex;
    gap: 0.5rem;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 12px;
  }
  button {
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.45rem 0.8rem;
  }
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .scanbar {
    margin-top: 0.75rem;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .scanpick {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 12px;
    color: var(--muted);
  }
  .scanpick select {
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.35rem 0.5rem;
    font: inherit;
  }
  .delta {
    font-size: 13px;
    font-weight: 600;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
    border: 1px solid var(--border);
  }
  .delta.up {
    color: #ff8a80;
    border-color: #b3261e;
  }
  .delta.down {
    color: #7ee2a8;
    border-color: #1e7a46;
  }
  .delta-detail {
    font-size: 12px;
    color: var(--muted);
  }
  .added {
    color: #ff8a80;
  }
  .resolved {
    color: #7ee2a8;
  }
  .persisting {
    color: var(--muted);
  }
  .ai {
    margin-top: 0.75rem;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.75rem;
  }
  .ai-row {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .bar {
    flex: 1;
    min-width: 14rem;
  }
  .error {
    color: var(--danger);
  }
  .entries {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .entry {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.6rem 0.75rem;
  }
  .erow {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .crit {
    color: var(--muted);
    font-size: 12px;
  }
  .prio {
    font-size: 11px;
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    border: 1px solid var(--border);
  }
  .p1 {
    color: #fff;
    background: #b3261e;
    border-color: #b3261e;
  }
  .p2 {
    color: #fff;
    background: #c77700;
    border-color: #c77700;
  }
  .review {
    font-size: 11px;
    color: #e0b341;
  }
  .notes {
    color: var(--muted);
    font-size: 13px;
    white-space: pre-wrap;
  }
  .findings-head {
    display: flex;
    align-items: center;
  }
  .sel {
    margin-left: auto;
    display: flex;
    gap: 0.4rem;
  }
</style>
