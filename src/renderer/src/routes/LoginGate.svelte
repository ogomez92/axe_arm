<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
</script>

<section class="panel">
  <h2>Log in before scanning</h2>
  <p>Start URL: <code>{app.project?.config.startUrl}</code></p>
  <p class="muted">
    Open the login window and sign in by hand (SSO, 2FA, paywall). The offscreen scanner reuses
    that same session, so it can reach authenticated pages.
  </p>
  <div class="actions">
    <button onclick={() => app.openLogin()}>Open login window</button>
    <button class="primary" onclick={() => app.startScan()}>Continue to scan</button>
    <button class="ghost" onclick={() => (app.view = 'home')}>Cancel</button>
  </div>
</section>

<style>
  .panel {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1.25rem;
    max-width: 640px;
  }
  h2 {
    margin: 0 0 0.5rem;
  }
  code {
    font-family: ui-monospace, monospace;
  }
  .muted {
    color: var(--muted);
  }
  .actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 1rem;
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
  .ghost {
    color: var(--muted);
  }
</style>
