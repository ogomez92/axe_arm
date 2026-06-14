<script lang="ts">
  import type { Finding } from '@shared/models'
  import ScreenshotThumb from './ScreenshotThumb.svelte'

  let {
    finding,
    selected,
    onToggle,
    projectId
  }: {
    finding: Finding
    selected: boolean
    onToggle: (id: string) => void
    projectId: string | null
  } = $props()

  const priorityLabel = ['', 'blocker', 'serious', 'minor']
</script>

<div class="card" class:selected>
  <label class="check">
    <input type="checkbox" checked={selected} onchange={() => onToggle(finding.id)} />
  </label>
  <div class="body">
    <div class="row1">
      <span class="rule">{finding.ruleId}</span>
      {#if finding.criterionNumber}<span class="crit">WCAG {finding.criterionNumber}</span>{/if}
      <span class="prio p{finding.priority}">P{finding.priority} · {priorityLabel[finding.priority]}</span>
      {#if finding.resultType === 'incomplete'}<span class="review">needs review</span>{/if}
      {#if finding.elementScreenshot}
        <ScreenshotThumb
          {projectId}
          relPath={finding.elementScreenshot}
          label={`${finding.ruleId} · ${finding.primaryPageLabel}`}
        />
      {/if}
    </div>
    <div class="help">{finding.pass1?.title ?? finding.help}</div>
    {#if finding.pass1}
      <div class="desc">{finding.pass1.description}</div>
    {/if}
    <div class="meta">
      <span>{finding.primaryPageLabel}</span>
      <span>· {finding.occurrences.length} occurrence{finding.occurrences.length === 1 ? '' : 's'}</span>
      {#if finding.framePath?.length}<span>· in frame</span>{/if}
    </div>
  </div>
</div>

<style>
  .card {
    display: flex;
    gap: 0.6rem;
    padding: 0.6rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--panel);
    margin-bottom: 0.5rem;
  }
  .card.selected {
    border-color: var(--accent);
  }
  .body {
    flex: 1;
    min-width: 0;
  }
  .row1 {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 0.25rem;
  }
  .rule {
    font-family: ui-monospace, monospace;
    font-weight: 600;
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
  .p3 {
    color: var(--muted);
  }
  .review {
    font-size: 11px;
    color: #e0b341;
  }
  .help {
    font-size: 13px;
  }
  .desc {
    font-size: 12px;
    color: var(--muted);
    margin-top: 0.2rem;
  }
  .meta {
    margin-top: 0.3rem;
    font-size: 11px;
    color: var(--muted);
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
</style>
