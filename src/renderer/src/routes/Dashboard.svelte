<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import FindingCard from '../lib/components/FindingCard.svelte'
  import ScreenshotThumb from '../lib/components/ScreenshotThumb.svelte'
  import ProgressBar from '../lib/components/ProgressBar.svelte'

  const project = $derived(app.project)
  const findings = $derived(project?.findings ?? [])
  const findingById = $derived(new Map(findings.map((f) => [f.id, f] as const)))
  const interpreted = $derived(findings.filter((f) => f.pass1).length)
  const selectedCount = $derived(app.selectedIds().length)
  const scannedPages = $derived((project?.pages ?? []).filter((p) => p.status === 'scanned').length)
  const pass2 = $derived(project?.pass2 ?? [])
</script>

<section>
  <div class="head">
    <div>
      <h2>{project?.name ?? 'Dashboard'}</h2>
      <p class="muted">
        {findings.length} unique issues · {scannedPages} pages scanned · state: {project?.scanState}
        {#if app.scanDoneState === 'cancelled'} · (scan cancelled — partial results){/if}
      </p>
    </div>
    <div class="head-actions">
      <button onclick={() => (app.view = 'home')}>New scan</button>
      <button class="primary" onclick={() => app.exportReport()}>Export report</button>
    </div>
  </div>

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
