<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import type { ScanConfig, AiSettings } from '@shared/models'
  import ScanForm from '../lib/components/ScanForm.svelte'

  const project = $derived(app.project)

  async function start(name: string, config: ScanConfig, ai: AiSettings): Promise<void> {
    await app.startRescan(name, config, ai)
  }
</script>

<section>
  <div class="head">
    <div>
      <h2>Re-scan settings</h2>
      <p class="muted">
        Adjust the crawl settings for this run. Changes are saved to the project and used for the
        new scan; the previous scans stay in history.
      </p>
    </div>
    <button class="ghost" onclick={() => (app.view = 'dashboard')}>Cancel</button>
  </div>

  {#if project}
    <div class="form-wrap">
      <ScanForm
        heading={project.name}
        submitLabel="Save settings &amp; start scan"
        initialName={project.name}
        initialConfig={project.config}
        initialAi={project.aiSettings}
        onSubmit={start}
      />
    </div>
  {:else}
    <p class="muted">No project open.</p>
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
  .muted {
    color: var(--muted);
    font-size: 13px;
    max-width: 48rem;
  }
  .head button {
    margin-left: auto;
  }
  .ghost {
    background: var(--bg);
    color: var(--muted);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.45rem 0.8rem;
  }
  .form-wrap {
    max-width: 520px;
    margin-top: 1rem;
  }
</style>
