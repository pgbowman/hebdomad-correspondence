<script lang="ts">
  // The generations as a small map: one column per generation, a line from each Hebdomad to what it split from.
  import type { Id, Period } from '../engine/index.ts'
  import { roman, sound } from './util.ts'

  let { periods, selected, onpick }: { periods: Period[]; selected: Id; onpick: (id: Id) => void } = $props()

  type Node = { id: Id; gen: number; label: string; title: string; here: boolean; x: number; y: number }
  const W = 128, H = 104, R = 23
  const layout = $derived.by(() => {
    const known = new Map(periods.map((p) => [p.id, p]))
    const nodes = new Map<Id, Node>()
    const add = (id: Id, gen: number, title: string, here: boolean) => {
      if (!nodes.has(id)) nodes.set(id, { id, gen, label: here ? roman(gen) : '?', title, here, x: 0, y: 0 })
    }
    for (const p of periods) add(p.id, p.generation, p.title ?? '', true)
    for (const p of periods) for (const id of p.parents) if (!known.has(id)) add(id, Math.max(1, p.generation - 1), 'Not in this copy', false)
    const gens = [...new Set([...nodes.values()].map((n) => n.gen))].sort((a, b) => a - b)
    let rows = 1
    gens.forEach((g, col) => {
      const column = [...nodes.values()].filter((n) => n.gen === g).sort((a, b) => (a.id < b.id ? -1 : 1))
      rows = Math.max(rows, column.length)
      column.forEach((n, row) => { n.x = R + 40 + col * W; n.y = R + 6 + row * H })
    })
    const lines = periods.flatMap((p) => p.parents.map((id) => ({ from: nodes.get(id)!, to: nodes.get(p.id)! })))
    return { nodes: [...nodes.values()], lines, width: R * 2 + 12 + (gens.length - 1) * W + 70, height: R * 2 + 12 + (rows - 1) * H + 44 }
  })
</script>

<div class="map" style="width:{layout.width}px;height:{layout.height}px" role="group" aria-label="Generations">
  <svg width={layout.width} height={layout.height} aria-hidden="true">
    {#each layout.lines as l (l.from.id + l.to.id)}
      <path d="M{l.from.x + R},{l.from.y} C{l.from.x + W / 2},{l.from.y} {l.to.x - W / 2},{l.to.y} {l.to.x - R},{l.to.y}" />
    {/each}
  </svg>
  {#each layout.nodes as n (n.id)}
    <button class="node" class:picked={n.id === selected} class:ghost={!n.here} disabled={!n.here}
      style="left:{n.x - R}px;top:{n.y - R}px" aria-pressed={n.id === selected}
      aria-label="Hebdomad {n.here ? roman(n.gen) : 'not in this copy'}{n.title ? `, ${n.title}` : ''}"
      onclick={() => { sound.play('tap'); onpick(n.id) }}>
      <b>{n.label}</b>
      <span>{n.title}</span>
    </button>
  {/each}
</div>

<style>
  .map { position: relative; max-width: 100%; }
  svg { position: absolute; inset: 0; }
  path { fill: none; stroke: var(--line); stroke-width: 4; stroke-linecap: round; }
  .node { position: absolute; width: 46px; height: 46px; border-radius: 50%; border: 0; background: var(--ink); color: var(--bg); font-weight: 900; cursor: pointer; display: grid; place-items: center; padding: 0; }
  .node b { font-size: 0.95rem; }
  .node span { position: absolute; top: 52px; left: 50%; transform: translateX(-50%); width: 112px; text-align: center; font-size: 0.6875rem; line-height: 1.2; font-weight: 800; color: var(--soft); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .node.picked { background: var(--frost); color: #fff; }
  .node.ghost { background: var(--line); color: var(--soft); cursor: default; }
</style>
