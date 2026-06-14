<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from '../lib/stores/app.svelte'
  import {
    SELECTABLE_MODELS,
    DEFAULT_MODEL,
    DEFAULT_MAX_PAGES,
    DEFAULT_SAMPLES_PER_TEMPLATE
  } from '@shared/constants'
  import type { AuthMode, ModelId } from '@shared/models'

  let name = $state(`Scan ${new Date().toISOString().slice(0, 10)}`)
  let startUrl = $state('')
  let maxPages = $state(DEFAULT_MAX_PAGES)
  let samplesPerTemplate = $state(DEFAULT_SAMPLES_PER_TEMPLATE)
  let excludeText = $state('')
  let requireLogin = $state(true)
  let authMode = $state<AuthMode>('apiKey')
  let model = $state<ModelId>(DEFAULT_MODEL)
  let error = $state('')

  onMount(() => {
    void app.loadProjects()
  })

  $effect(() => {
    if (app.settings) {
      authMode = app.settings.authMode
      model = app.settings.model
    }
  })

  async function start(): Promise<void> {
    error = ''
    const url = startUrl.trim()
    if (!url) {
      error = 'Enter a start URL (including https://).'
      return
    }
    try {
      await app.newScan(
        name.trim() || 'Untitled scan',
        {
          startUrl: url,
          excludeGlobs: excludeText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          maxPages: Number(maxPages) || DEFAULT_MAX_PAGES,
          samplesPerTemplate: Number(samplesPerTemplate) || DEFAULT_SAMPLES_PER_TEMPLATE,
          requireLogin
        },
        { authMode, model }
      )
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    }
  }
</script>

<section class="grid">
  <div class="panel">
    <h2>New scan</h2>
    <label>Name<input bind:value={name} /></label>
    <label>Start URL<input bind:value={startUrl} placeholder="https://example.com" /></label>
    <div class="two">
      <label>Max pages<input type="number" min="1" bind:value={maxPages} /></label>
      <label>Samples / template<input type="number" min="1" bind:value={samplesPerTemplate} /></label>
    </div>
    <label
      >Exclude URL globs (one per line)
      <textarea bind:value={excludeText} rows="3" placeholder="**/logout*&#10;/admin/**"></textarea>
    </label>
    <label class="check"><input type="checkbox" bind:checked={requireLogin} /> Log in before scanning</label>
    <div class="two">
      <label
        >Auth
        <select bind:value={authMode}>
          <option value="apiKey">API key</option>
          <option value="bedrock">Amazon Bedrock</option>
        </select>
      </label>
      <label
        >Model
        <select bind:value={model}>
          {#each SELECTABLE_MODELS as m (m)}<option value={m}>{m}</option>{/each}
        </select>
      </label>
    </div>
    {#if error}<p class="error">{error}</p>{/if}
    <button class="primary" onclick={start}>Create &amp; start scan</button>
  </div>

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
  label {
    display: block;
    margin-bottom: 0.6rem;
    font-size: 13px;
    color: var(--muted);
  }
  label.check {
    color: var(--text);
  }
  input,
  textarea,
  select {
    width: 100%;
    margin-top: 0.2rem;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.4rem 0.5rem;
    font: inherit;
  }
  label.check input {
    width: auto;
    margin-right: 0.4rem;
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }
  .primary {
    background: var(--accent);
    color: #fff;
    border: none;
    border-radius: 7px;
    padding: 0.55rem 1rem;
    width: 100%;
    margin-top: 0.4rem;
  }
  .error {
    color: var(--danger);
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
