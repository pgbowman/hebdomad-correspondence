<script lang="ts">
  // A windswept landscape or seascape in Nord colors, drawn from a seed.
  // Every Hebdomad gets its own, made from its ID, with no image files.
  import { hashOf } from './util.ts'

  let { seed, low = false }: { seed: string; low?: boolean } = $props()
  const W = 1200, H = 400

  function random(start: number) {
    let a = start >>> 0
    return () => {
      a = (a + 0x6d2b79f5) >>> 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  const scene = $derived.by(() => {
    const r = random(hashOf(seed))
    const sea = r() < 0.5
    const scale = low ? 0.62 : 1
    const ridge = (base: number, amp: number, lean: number) => {
      const waves = [0, 1, 2, 3].map((k) => ({ f: (0.6 + r() * 1.1) * (k + 1), p: r() * Math.PI * 2, w: 1 / (k + 1.2) }))
      let d = `M0,${H}`
      for (let x = 0; x <= W; x += 16) {
        const t = x / W
        const height = waves.reduce((sum, v) => sum + v.w * Math.sin(t * Math.PI * 2 * v.f + v.p), 0)
        const envelope = lean === 0 ? 1 : Math.max(0, lean > 0 ? 1 - t * lean : 1 - (1 - t) * -lean)
        d += ` L${x},${(base - amp * scale * envelope * (0.55 + 0.45 * height)).toFixed(1)}`
      }
      return d + ` L${W},${H} Z`
    }
    const sun = { x: 180 + r() * 840, y: (low ? 250 : 150) + r() * 60, rad: 30 + r() * 22 }
    const streaks = Array.from({ length: 10 }, () => {
      const x = r() * W, y = 30 + r() * (low ? 230 : 190), len = 90 + r() * 240
      return { x1: x, y1: y, x2: x + len, y2: y - len * (0.035 + r() * 0.03), w: 1.5 + r() * 2.5, o: 0.35 + r() * 0.45 }
    })
    if (sea) {
      const horizon = low ? 318 : 262
      const side = r() < 0.5 ? 1 : -1
      const waves = Array.from({ length: 8 }, (_, i) => {
        const y = horizon + 10 + i * i * 1.9 + i * 6, amp = 1.2 + i * 0.9, f = 9 - i * 0.7, p = r() * 6
        let d = ''
        for (let x = -20; x <= W + 20; x += 12) d += `${d ? ' L' : 'M'}${x},${(y + amp * Math.sin((x / W) * Math.PI * 2 * f + p)).toFixed(1)}`
        return { d, o: 0.25 + i * 0.07, w: 1 + i * 0.25 }
      })
      return { sea, sun, streaks, horizon, waves,
        layers: [
          { d: ridge(horizon, 70, side * 1.5), fill: '#b9c7da' },
          { d: ridge(horizon, 120, side * 2.6), fill: '#81a1c1' },
        ],
        cliff: { d: ridge(H + 10, 150, -side * 3.4), fill: '#3b4252' } }
    }
    const fills = ['#d3dbe7', '#b5c4d8', '#8aa4c4', '#5e81ac', '#434c5e', '#2e3440']
    return { sea, sun, streaks, horizon: 0, waves: [], cliff: null,
      layers: fills.map((fill, i) => ({ d: ridge(250 + i * 30, 120 - i * 13, 0), fill })) }
  })
  const uid = $derived('s' + hashOf(seed).toString(36))
</script>

<svg viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dfe6f0" /><stop offset="0.55" stop-color="#eceff4" /><stop offset="0.8" stop-color="#f3e8d2" />
    </linearGradient>
    <linearGradient id="{uid}-sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9fb8d1" /><stop offset="1" stop-color="#5e81ac" />
    </linearGradient>
  </defs>
  <rect width={W} height={H} fill="url(#{uid}-sky)" />
  <circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.rad * 2.3} fill="#ebcb8b" opacity="0.22" />
  <circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.rad} fill="#ebcb8b" opacity="0.92" />
  {#each scene.streaks as s, i (i)}
    <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="#ffffff" stroke-width={s.w} stroke-linecap="round" opacity={s.o} />
  {/each}
  {#each scene.layers as l, i (i)}<path d={l.d} fill={l.fill} />{/each}
  {#if scene.sea}
    <rect y={scene.horizon} width={W} height={H - scene.horizon} fill="url(#{uid}-sea)" />
    {#each scene.waves as w, i (i)}<path d={w.d} fill="none" stroke="#eceff4" stroke-width={w.w} stroke-linecap="round" opacity={w.o} />{/each}
    {#if scene.cliff}<path d={scene.cliff.d} fill={scene.cliff.fill} />{/if}
  {/if}
</svg>

<style>
  svg { display: block; width: 100%; height: 100%; }
</style>
