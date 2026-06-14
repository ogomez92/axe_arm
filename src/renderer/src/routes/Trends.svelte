<script lang="ts">
  import { app } from '../lib/stores/app.svelte'
  import { buildTrendSeries } from '@shared/scan-metrics'

  const project = $derived(app.project)
  const series = $derived(buildTrendSeries(project?.scans ?? []))

  // Chart geometry (CSS px in the SVG viewBox).
  const LEFT = 36
  const TOP = 14
  const PLOT_H = 170
  const BAR_W = 46
  const GAP = 20
  const RIGHT = 16
  const LABEL_H = 40

  const maxTotal = $derived(Math.max(1, ...series.map((s) => s.total)))
  const width = $derived(LEFT + series.length * (BAR_W + GAP) + RIGHT)
  const height = TOP + PLOT_H + LABEL_H
  const baseY = TOP + PLOT_H

  const COLORS = { p1: '#b3261e', p2: '#c77700', p3: '#6b7280' }

  interface Bar {
    x: number
    total: number
    segs: { y: number; h: number; fill: string }[]
    labelTop: number
    index: number
    date: string
  }

  const bars = $derived<Bar[]>(
    series.map((s, i) => {
      const x = LEFT + i * (BAR_W + GAP)
      const scale = PLOT_H / maxTotal
      const segs: Bar['segs'] = []
      let acc = 0
      for (const part of [
        { v: s.p1, fill: COLORS.p1 },
        { v: s.p2, fill: COLORS.p2 },
        { v: s.p3, fill: COLORS.p3 }
      ]) {
        if (part.v <= 0) continue
        const h = part.v * scale
        segs.push({ y: baseY - (acc + part.v) * scale, h, fill: part.fill })
        acc += part.v
      }
      return {
        x,
        total: s.total,
        segs,
        labelTop: baseY - s.total * scale - 6,
        index: s.index,
        date: new Date(s.createdAt).toLocaleDateString()
      }
    })
  )

  // Table rows newest-first.
  const rows = $derived([...series].reverse())

  function fmtNet(added: number, resolved: number): string {
    const net = added - resolved
    return net > 0 ? `+${net}` : `${net}`
  }
</script>

<section>
  <div class="head">
    <h2>Trends — {project?.name ?? ''}</h2>
    <button onclick={() => (app.view = 'dashboard')}>← Back to dashboard</button>
  </div>

  {#if series.length === 0}
    <p class="muted">No scans yet.</p>
  {:else}
    <div class="legend">
      <span><i style="background:{COLORS.p1}"></i> P1 critical</span>
      <span><i style="background:{COLORS.p2}"></i> P2 serious</span>
      <span><i style="background:{COLORS.p3}"></i> P3 moderate/minor</span>
    </div>

    <div class="chart">
      <svg viewBox="0 0 {width} {height}" width={width} {height} role="img"
        aria-label="Issue counts per scan, stacked by priority">
        <!-- baseline + max gridline -->
        <line x1={LEFT} y1={baseY} x2={width - RIGHT} y2={baseY} stroke="var(--border)" />
        <line x1={LEFT} y1={TOP} x2={width - RIGHT} y2={TOP} stroke="var(--border)" stroke-dasharray="3 3" />
        <text x={LEFT - 6} y={baseY + 4} text-anchor="end" class="axis">0</text>
        <text x={LEFT - 6} y={TOP + 4} text-anchor="end" class="axis">{maxTotal}</text>

        {#each bars as b (b.index)}
          {#each b.segs as seg, si (si)}
            <rect x={b.x} y={seg.y} width={BAR_W} height={seg.h} fill={seg.fill} rx="1" />
          {/each}
          <text x={b.x + BAR_W / 2} y={b.labelTop} text-anchor="middle" class="total">{b.total}</text>
          <text x={b.x + BAR_W / 2} y={baseY + 16} text-anchor="middle" class="axis">S{b.index}</text>
          <text x={b.x + BAR_W / 2} y={baseY + 30} text-anchor="middle" class="axis small">{b.date}</text>
        {/each}
      </svg>
    </div>

    <table>
      <thead>
        <tr>
          <th>Scan</th><th>Date</th><th>Total</th>
          <th>P1</th><th>P2</th><th>P3</th>
          <th>New</th><th>Resolved</th><th>Persisting</th><th>Net</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as r (r.scanId)}
          <tr class:active={r.scanId === app.activeScan?.id}>
            <td>
              <button class="link" onclick={() => app.switchScan(r.scanId)}>S{r.index}</button>
            </td>
            <td>{new Date(r.createdAt).toLocaleString()}</td>
            <td class="num strong">{r.total}</td>
            <td class="num">{r.p1}</td>
            <td class="num">{r.p2}</td>
            <td class="num">{r.p3}</td>
            <td class="num added">{r.diff.previousScanId ? `+${r.diff.added}` : '—'}</td>
            <td class="num resolved">{r.diff.previousScanId ? `−${r.diff.resolved}` : '—'}</td>
            <td class="num">{r.diff.previousScanId ? r.diff.persisting : '—'}</td>
            <td class="num">{r.diff.previousScanId ? fmtNet(r.diff.added, r.diff.resolved) : '—'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="muted small">
      New / resolved are computed by comparing each scan's findings to the previous scan
      (by stable element signature). Click a scan id to open it on the dashboard.
    </p>
  {/if}
</section>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
  h2 {
    margin: 0;
  }
  .head button {
    margin-left: auto;
    background: var(--bg);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.45rem 0.8rem;
  }
  .legend {
    display: flex;
    gap: 1rem;
    margin: 1rem 0 0.5rem;
    font-size: 12px;
    color: var(--muted);
  }
  .legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 0.3rem;
    vertical-align: middle;
  }
  .chart {
    overflow-x: auto;
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.5rem;
  }
  .axis {
    fill: var(--muted);
    font-size: 11px;
  }
  .axis.small {
    font-size: 9px;
  }
  .total {
    fill: var(--text);
    font-size: 11px;
    font-weight: 600;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 1rem;
    font-size: 13px;
  }
  th,
  td {
    border-bottom: 1px solid var(--border);
    padding: 0.4rem 0.5rem;
    text-align: left;
  }
  td.num,
  th:nth-child(n + 3) {
    text-align: right;
  }
  td.strong {
    font-weight: 600;
  }
  tr.active {
    background: var(--panel);
  }
  .added {
    color: #ff8a80;
  }
  .resolved {
    color: #7ee2a8;
  }
  .link {
    background: transparent;
    border: none;
    color: var(--accent);
    cursor: pointer;
    padding: 0;
    font: inherit;
    text-decoration: underline;
  }
  .muted {
    color: var(--muted);
  }
  .small {
    font-size: 12px;
  }
</style>
