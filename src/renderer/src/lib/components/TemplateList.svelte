<script lang="ts">
  import type { TemplateGroup, TemplateOverride } from '@shared/models'

  let {
    templates,
    onOverride
  }: {
    templates: TemplateGroup[]
    onOverride: (signature: string, override: TemplateOverride | null) => void
  } = $props()
</script>

<table>
  <thead>
    <tr>
      <th>Template</th>
      <th>Scanned</th>
      <th>Override</th>
    </tr>
  </thead>
  <tbody>
    {#each templates as t (t.signature)}
      <tr>
        <td class="sig">{t.signature}</td>
        <td class="num">{t.scannedCount}</td>
        <td class="ovr">
          <button class:active={t.override === 'force-scan-all'} onclick={() => onOverride(t.signature, 'force-scan-all')}>force all</button>
          <button class:active={t.override === 'exclude'} onclick={() => onOverride(t.signature, 'exclude')}>exclude</button>
          <button onclick={() => onOverride(t.signature, null)}>clear</button>
        </td>
      </tr>
    {/each}
    {#if templates.length === 0}
      <tr><td colspan="3" class="muted">No templates discovered yet.</td></tr>
    {/if}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  th,
  td {
    text-align: left;
    padding: 0.35rem 0.5rem;
    border-bottom: 1px solid var(--border);
  }
  .sig {
    font-family: ui-monospace, monospace;
  }
  .num {
    text-align: right;
    width: 4rem;
  }
  .ovr {
    width: 14rem;
  }
  .muted {
    color: var(--muted);
  }
  button {
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 0.15rem 0.4rem;
    margin-right: 0.25rem;
    font-size: 12px;
  }
  button.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
</style>
