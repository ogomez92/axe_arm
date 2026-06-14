<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from '../lib/stores/app.svelte'
  import { DEFAULT_MAX_PAGES, DEFAULT_SAMPLES_PER_TEMPLATE } from '@shared/constants'
  import type { ScanConfig, AiSettings } from '@shared/models'
  import ScanForm from '../lib/components/ScanForm.svelte'

  const defaultName = `Scan ${new Date().toISOString().slice(0, 10)}`
  const defaultConfig: ScanConfig = {
    startUrl: '',
    excludeGlobs: [],
    maxPages: DEFAULT_MAX_PAGES,
    samplesPerTemplate: DEFAULT_SAMPLES_PER_TEMPLATE,
    requireLogin: true
  }
  const initialAi = $derived(
    app.settings ? { authMode: app.settings.authMode, model: app.settings.model } : undefined
  )

  onMount(() => {
    void app.loadProjects()
  })

  async function start(name: string, config: ScanConfig, ai: AiSettings): Promise<void> {
    await app.newScan(name, config, ai)
  }
</script>

<section class="grid">
  <ScanForm
    heading="New scan"
    submitLabel="Create &amp; start scan"
    initialName={defaultName}
    initialConfig={defaultConfig}
    {initialAi}
    onSubmit={start}
  />

  <div class="panel">
    <h2>Recent projects</h2>
    {#if app.projects.length === 0}
      <p class="muted">No saved scans yet.</p>
    {:else}
      <ul class="projects">
        {#each app.projects as p (p.id)}
          <li>
            <button class="open" onclick={() => app.openExisting(p)}>
              <span class="pname">{p.name}</span>
              <span class="pmeta">
                {p.scanCount} scan{p.scanCount === 1 ? '' : 's'} · {p.lastIssueCount} issues ·
                {p.scanState} · {new Date(p.updatedAt).toLocaleString()}
              </span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</section>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    max-width: 980px;
  }
  .panel {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1rem;
  }
  h2 {
    margin: 0 0 0.75rem;
  }
  .muted {
    color: var(--muted);
  }
  .projects {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .open {
    width: 100%;
    text-align: left;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.6rem;
    margin-bottom: 0.4rem;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    color: var(--text);
  }
  .pmeta {
    font-size: 11px;
    color: var(--muted);
  }
</style>
