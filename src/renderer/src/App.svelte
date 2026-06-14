<script lang="ts">
  import { onMount } from 'svelte'
  import { app } from './lib/stores/app.svelte'
  import { api } from './lib/api'
  import NewScan from './routes/NewScan.svelte'
  import LoginGate from './routes/LoginGate.svelte'
  import Scanning from './routes/Scanning.svelte'
  import Dashboard from './routes/Dashboard.svelte'
  import Trends from './routes/Trends.svelte'
  import Rescan from './routes/Rescan.svelte'
  import Settings from './routes/Settings.svelte'

  onMount(() => {
    void app.loadSettings()
    void app.loadProjects()
    const unsubs = [
      api.onScanProgress((p) => app.setProgress(p)),
      api.onScanTemplate((t) => app.applyTemplate(t)),
      api.onScanFinding((f) => app.addFinding(f)),
      api.onScanDone((d) => {
        if (d.error) app.toast = d.error
        void app.scanFinished(d.state)
      }),
      api.onAiPass1Progress((p) => {
        app.pass1Done = p.done
        app.pass1Total = p.total
        if (p.error) app.aiError = p.error
      }),
      api.onAiPass1Done(() => {
        app.aiRunning = false
        app.aiStage = 'idle'
        void app.reloadProject()
      }),
      api.onAiPass2Done(() => {
        app.aiRunning = false
        app.aiStage = 'idle'
        void app.reloadProject()
      }),
      api.onAiError((e) => {
        app.aiError = e.message
        app.aiRunning = false
        app.aiStage = 'idle'
      })
    ]
    return () => unsubs.forEach((u) => u())
  })

  $effect(() => {
    if (app.toast) {
      const id = setTimeout(() => (app.toast = null), 4500)
      return () => clearTimeout(id)
    }
    return undefined
  })
</script>

<div class="shell">
  <header>
    <strong>Axe-Arm</strong>
    <span class="sub">accessibility scanner · WCAG 2.2 AA</span>
    <nav>
      <button
        class:active={app.view === 'home'}
        onclick={() => {
          app.view = 'home'
          void app.loadProjects()
        }}>Home</button
      >
      <button
        class:active={app.view === 'settings'}
        onclick={() => {
          app.view = 'settings'
          void app.loadSettings()
        }}>Settings</button
      >
    </nav>
  </header>

  <main>
    {#if app.view === 'home'}
      <NewScan />
    {:else if app.view === 'login'}
      <LoginGate />
    {:else if app.view === 'scanning'}
      <Scanning />
    {:else if app.view === 'dashboard'}
      <Dashboard />
    {:else if app.view === 'trends'}
      <Trends />
    {:else if app.view === 'rescan'}
      <Rescan />
    {:else if app.view === 'settings'}
      <Settings />
    {/if}
  </main>

  {#if app.toast}
    <div class="toast">{app.toast}</div>
  {/if}
</div>

<style>
  .shell {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.6rem 1rem;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
  }
  .sub {
    color: var(--muted);
    font-size: 12px;
  }
  nav {
    margin-left: auto;
    display: flex;
    gap: 0.4rem;
  }
  nav button {
    background: transparent;
    color: var(--muted);
    border: 1px solid transparent;
    border-radius: 6px;
    padding: 0.3rem 0.7rem;
  }
  nav button.active {
    color: var(--text);
    border-color: var(--border);
    background: var(--bg);
  }
  main {
    flex: 1;
    overflow: auto;
    padding: 1rem 1.25rem;
  }
  .toast {
    position: fixed;
    bottom: 1rem;
    left: 50%;
    transform: translateX(-50%);
    background: var(--panel);
    border: 1px solid var(--accent);
    color: var(--text);
    padding: 0.5rem 0.9rem;
    border-radius: 8px;
    max-width: 80%;
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
  }
</style>
