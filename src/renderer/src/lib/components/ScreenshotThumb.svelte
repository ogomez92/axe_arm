<script lang="ts">
  import { api } from '../api'

  let {
    projectId,
    relPath,
    label = 'Element screenshot'
  }: { projectId: string | null; relPath: string; label?: string } = $props()

  let src = $state<string | null>(null)
  let failed = $state(false)
  let loading = false
  let open = $state(false)
  let anchor = $state<HTMLButtonElement | null>(null)

  async function load(): Promise<void> {
    if (src || failed || loading || !projectId) return
    loading = true
    const data = await api.getScreenshot({ projectId, relPath })
    loading = false
    if (data) src = data
    else failed = true
  }

  // Only fetch the bytes once the chip scrolls into view.
  $effect(() => {
    const el = anchor
    if (!el) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        void load()
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  })

  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') open = false
  }
</script>

<button
  class="thumb"
  bind:this={anchor}
  type="button"
  title={open ? label : `View screenshot — ${label}`}
  aria-label={`View screenshot — ${label}`}
  onclick={() => src && (open = true)}
>
  {#if src}
    <img {src} alt={label} />
  {:else if failed}
    <span class="ph" aria-hidden="true">⚠</span>
  {:else}
    <span class="ph" aria-hidden="true">📷</span>
  {/if}
</button>

{#if open && src}
  <div class="overlay">
    <button class="backdrop" aria-label="Close screenshot" onclick={() => (open = false)}></button>
    <figure class="light">
      <button class="close" type="button" aria-label="Close screenshot" onclick={() => (open = false)}
        >✕</button
      >
      <img {src} alt={label} />
      <figcaption>{label}</figcaption>
    </figure>
  </div>
{/if}

<svelte:window onkeydown={onKey} />

<style>
  .thumb {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 22px;
    min-width: 22px;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 4px;
    background: var(--panel);
    cursor: pointer;
    overflow: hidden;
    line-height: 0;
  }
  .thumb:hover {
    border-color: var(--accent);
  }
  .thumb img {
    height: 22px;
    width: auto;
    max-width: 64px;
    object-fit: cover;
    display: block;
  }
  .ph {
    font-size: 12px;
    line-height: 1;
    padding: 0 3px;
  }

  .overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 2rem;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: rgba(0, 0, 0, 0.7);
    cursor: zoom-out;
  }
  .light {
    position: relative;
    margin: 0;
    max-width: 90vw;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.75rem;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
  }
  .light img {
    max-width: 86vw;
    max-height: 78vh;
    object-fit: contain;
    border-radius: 4px;
  }
  figcaption {
    font-size: 12px;
    color: var(--muted);
    text-align: center;
  }
  .close {
    position: absolute;
    top: -10px;
    right: -10px;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: var(--panel);
    color: var(--muted);
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
  }
  .close:hover {
    color: #fff;
    border-color: var(--accent);
  }
</style>
