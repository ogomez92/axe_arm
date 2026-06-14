<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import TemplateList from '../lib/components/TemplateList.svelte'

  const recent = $derived(app.liveFindings.slice(-15).reverse())
</script>

<section>
  <div class="head">
    <h2>Scanning…</h2>
    {#if app.scanRunning}
      <button class="cancel" onclick={() => app.cancelScan()}>Cancel scan</button>
    {/if}
  </div>

  <div class="stats">
    <div><span>{app.progress?.pagesScanned ?? 0}</span>pages scanned</div>
    <div><span>{app.progress?.pagesSkipped ?? 0}</span>skipped</div>
    <div><span>{app.progress?.linksQueued ?? 0}</span>queued</div>
    <div><span>{app.progress?.issuesFound ?? 0}</span>issues</div>
    <div><span>{app.progress?.templatesDiscovered ?? 0}</span>templates</div>
  </div>
  <p class="current">Current: <code>{app.progress?.currentUrl ?? '—'}</code></p>

  <h3>URL templates</h3>
  <TemplateList templates={app.templates} onOverride={(s, o) => app.setTemplateOverride(s, o)} />

  <h3>Recent findings</h3>
  <ul class="recent">
    {#each recent as f (f.id)}
      <li><code>{f.ruleId}</code> — {f.primaryPageLabel}</li>
    {/each}
    {#if recent.length === 0}<li class="muted">No findings yet.</li>{/if}
  </ul>
</section>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  h2 {
    margin: 0;
  }
  h3 {
    margin: 1.25rem 0 0.5rem;
  }
  .cancel {
    margin-left: auto;
    background: var(--danger);
    color: #fff;
    border: none;
    border-radius: 7px;
    padding: 0.45rem 0.9rem;
  }
  .stats {
    display: flex;
    gap: 1rem;
    margin-top: 0.75rem;
    flex-wrap: wrap;
  }
  .stats div {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.5rem 0.8rem;
    color: var(--muted);
    font-size: 12px;
    display: flex;
    flex-direction: column;
  }
  .stats span {
    color: var(--text);
    font-size: 20px;
    font-variant-numeric: tabular-nums;
  }
  .current code {
    font-family: ui-monospace, monospace;
    color: var(--accent);
  }
  .recent {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 13px;
  }
  .recent li {
    padding: 0.2rem 0;
    border-bottom: 1px solid var(--border);
  }
  .muted {
    color: var(--muted);
  }
</style>
