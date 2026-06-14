<script lang="ts">
  import { untrack } from 'svelte'
  import {
    SELECTABLE_MODELS,
    DEFAULT_MODEL,
    DEFAULT_MAX_PAGES,
    DEFAULT_SAMPLES_PER_TEMPLATE
  } from '@shared/constants'
  import type { AuthMode, ModelId, ScanConfig, AiSettings } from '@shared/models'

  interface Props {
    heading: string
    submitLabel: string
    initialName?: string
    initialConfig: ScanConfig
    /** Defaults for auth/model; may arrive async (settings load) — re-seeds when it changes. */
    initialAi?: AiSettings
    onSubmit: (name: string, config: ScanConfig, ai: AiSettings) => Promise<void> | void
  }

  let {
    heading,
    submitLabel,
    initialName = '',
    initialConfig,
    initialAi = undefined,
    onSubmit
  }: Props = $props()

  // One-time snapshot of the incoming values into editable form state.
  const form = $state(
    untrack(() => ({
      name: initialName,
      startUrl: initialConfig.startUrl,
      maxPages: initialConfig.maxPages,
      samplesPerTemplate: initialConfig.samplesPerTemplate,
      excludeText: initialConfig.excludeGlobs.join('\n'),
      requireLogin: initialConfig.requireLogin,
      authMode: (initialAi?.authMode ?? 'apiKey') as AuthMode,
      model: (initialAi?.model ?? DEFAULT_MODEL) as ModelId
    }))
  )
  let error = $state('')
  let busy = $state(false)

  // Sync auth/model from defaults whenever they (re)load (e.g. settings arriving async).
  $effect(() => {
    if (initialAi) {
      form.authMode = initialAi.authMode
      form.model = initialAi.model
    }
  })

  async function submit(): Promise<void> {
    error = ''
    const url = form.startUrl.trim()
    if (!url) {
      error = 'Enter a start URL (including https://).'
      return
    }
    busy = true
    try {
      await onSubmit(
        form.name.trim() || 'Untitled scan',
        {
          startUrl: url,
          excludeGlobs: form.excludeText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          maxPages: Number(form.maxPages) || DEFAULT_MAX_PAGES,
          samplesPerTemplate: Number(form.samplesPerTemplate) || DEFAULT_SAMPLES_PER_TEMPLATE,
          requireLogin: form.requireLogin
        },
        { authMode: form.authMode, model: form.model }
      )
    } catch (e) {
      error = e instanceof Error ? e.message : String(e)
    } finally {
      busy = false
    }
  }
</script>

<div class="panel">
  <h2>{heading}</h2>
  <label>Name<input bind:value={form.name} /></label>
  <label>Start URL<input bind:value={form.startUrl} placeholder="https://example.com" /></label>
  <div class="two">
    <label>Max pages<input type="number" min="1" bind:value={form.maxPages} /></label>
    <label>Samples / template<input type="number" min="1" bind:value={form.samplesPerTemplate} /></label>
  </div>
  <label
    >Exclude URL globs (one per line)
    <textarea bind:value={form.excludeText} rows="3" placeholder="**/logout*&#10;/admin/**"></textarea>
  </label>
  <label class="check"
    ><input type="checkbox" bind:checked={form.requireLogin} /> Log in before scanning</label
  >
  <div class="two">
    <label
      >Auth
      <select bind:value={form.authMode}>
        <option value="apiKey">API key</option>
        <option value="bedrock">Amazon Bedrock</option>
      </select>
    </label>
    <label
      >Model
      <select bind:value={form.model}>
        {#each SELECTABLE_MODELS as m (m)}<option value={m}>{m}</option>{/each}
      </select>
    </label>
  </div>
  {#if error}<p class="error">{error}</p>{/if}
  <button class="primary" disabled={busy} onclick={submit}>{submitLabel}</button>
</div>

<style>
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
  .primary:disabled {
    opacity: 0.6;
  }
  .error {
    color: var(--danger);
  }
</style>
