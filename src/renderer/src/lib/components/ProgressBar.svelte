<script lang="ts">
  let {
    value,
    max,
    label = ''
  }: { value: number; max: number; label?: string } = $props()
  const pct = $derived(max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0)
</script>

<div class="wrap">
  {#if label}<span class="label">{label}</span>{/if}
  <div class="bar"><div class="fill" style="width:{pct}%"></div></div>
  <span class="count">{value}/{max}</span>
</div>

<style>
  .wrap {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .label {
    color: var(--muted);
    min-width: 7rem;
  }
  .bar {
    flex: 1;
    height: 8px;
    background: var(--border);
    border-radius: 999px;
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: var(--accent);
    transition: width 0.2s ease;
  }
  .count {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    min-width: 4rem;
    text-align: right;
  }
</style>
