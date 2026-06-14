<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import { SELECTABLE_MODELS, DEFAULT_MODEL } from '@shared/constants'
  import type { AuthMode, ModelId } from '@shared/models'

  let authMode = $state<AuthMode>('apiKey')
  let model = $state<ModelId>(DEFAULT_MODEL)
  let apiKey = $state('')
  let testResult = $state('')

  $effect(() => {
    if (app.settings) {
      authMode = app.settings.authMode
      model = app.settings.model
    }
  })

  async function save(): Promise<void> {
    await app.saveSettings(authMode, model, apiKey)
    apiKey = ''
  }

  async function test(): Promise<void> {
    testResult = 'Testing…'
    testResult = await app.testCredentials(authMode, model)
  }
</script>

<section class="panel">
  <h2>Settings</h2>

  <label
    >Auth method
    <select bind:value={authMode}>
      <option value="apiKey">Anthropic API key</option>
      <option value="bedrock">Amazon Bedrock</option>
    </select>
  </label>

  <label
    >Model
    <select bind:value={model}>
      {#each SELECTABLE_MODELS as m (m)}<option value={m}>{m}</option>{/each}
    </select>
  </label>

  {#if authMode === 'apiKey'}
    <label
      >Anthropic API key {#if app.settings?.hasApiKey}<span class="ok">(saved)</span>{/if}
      <input type="password" bind:value={apiKey} placeholder="sk-ant-… (leave blank to keep)" />
    </label>
  {:else}
    <p class="muted">
      Bedrock uses your AWS environment credentials (AWS_REGION, AWS_ACCESS_KEY_ID, …). Model IDs
      are sent with the <code>anthropic.</code> prefix automatically.
    </p>
  {/if}

  <div class="actions">
    <button class="primary" onclick={save}>Save</button>
    <button onclick={test}>Test credentials</button>
  </div>
  {#if testResult}<p class="result">{testResult}</p>{/if}
</section>

<style>
  .panel {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1.25rem;
    max-width: 560px;
  }
  h2 {
    margin: 0 0 1rem;
  }
  label {
    display: block;
    margin-bottom: 0.75rem;
    font-size: 13px;
    color: var(--muted);
  }
  input,
  select {
    width: 100%;
    margin-top: 0.2rem;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.45rem 0.5rem;
    font: inherit;
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }
  button {
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.9rem;
  }
  .primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .muted {
    color: var(--muted);
  }
  .ok {
    color: #57c785;
  }
  .result {
    margin-top: 0.5rem;
  }
</style>
