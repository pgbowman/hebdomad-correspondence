<script lang="ts" module>
  import { countWords, LIMITS, localDate } from '../engine/index.ts'
  import { fromHtml } from './rich.ts'
  import { nowSeconds, store } from './util.ts'

  export interface PeriodDraft { question: string; title: string; convenor: string; essayHtml: string; zone: string; start: string }
  export const homeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
  export const blankDraft = (over: Partial<PeriodDraft> = {}): PeriodDraft => ({
    question: '', title: '', convenor: store.get('heb.name'), essayHtml: '', zone: homeZone(),
    start: localDate(nowSeconds(), over.zone ?? homeZone()), ...over,
  })
  export function essayOf(d: PeriodDraft) {
    const paragraphs = fromHtml(d.essayHtml, true)
    const words = paragraphs.reduce((n, p) => n + countWords(p), 0)
    const over = words > LIMITS.essayWords
    return { paragraphs, words, over, text: paragraphs.join('\n\n'),
      ready: d.question.trim() !== '' && d.convenor.trim() !== '' && words > 0 && !over && d.start !== '' }
  }
</script>

<script lang="ts">
  import Editor from './Editor.svelte'
  import { addDays, longDate } from './util.ts'

  let { draft = $bindable(), essayLabel = 'The essay', onedit = () => {} }: { draft: PeriodDraft; essayLabel?: string; onedit?: () => void } = $props()
  const zones: string[] = (() => {
    try { return Intl.supportedValuesOf('timeZone') } catch { return [draft.zone] }
  })()
  const essay = $derived(essayOf(draft))
  const initialHtml = draft.essayHtml
</script>

<label for="q">The question</label>
<input id="q" bind:value={draft.question} oninput={onedit} maxlength={LIMITS.questionChars} />

<label for="t">Title (optional)</label>
<input id="t" bind:value={draft.title} oninput={onedit} maxlength={LIMITS.titleChars} />

<label for="essay">{essayLabel}</label>
<div id="essay">
  <Editor html={initialHtml} label={essayLabel} tall hint="Up to 360 words. Each paragraph is something readers can answer."
    onchange={(h) => { draft.essayHtml = h; onedit() }} />
</div>
<div class="meter" class:over={essay.over} style="margin-top:0.6rem"><span style="width:{Math.min(100, (essay.words / LIMITS.essayWords) * 100)}%"></span></div>
<p class="count" class:over={essay.over} style="margin-top:0.3rem" aria-live="polite" data-test="essay-count">
  {essay.words} of {LIMITS.essayWords} words · {essay.paragraphs.length} {essay.paragraphs.length === 1 ? 'paragraph' : 'paragraphs'}
  {#if essay.over}· {essay.words - LIMITS.essayWords} over. Trim it to finish.{/if}
</p>

<label for="n">Your name or pseudonym</label>
<input id="n" bind:value={draft.convenor} oninput={onedit} maxlength={LIMITS.nameChars} autocomplete="name" />

<div class="two">
  <div>
    <label for="s">Day 1</label>
    <input id="s" type="date" bind:value={draft.start} oninput={onedit} />
  </div>
  <div>
    <label for="z">Time zone</label>
    <select id="z" bind:value={draft.zone} onchange={onedit}>
      {#each zones as z (z)}<option value={z}>{z.replaceAll('_', ' ')}</option>{/each}
    </select>
  </div>
</div>
{#if draft.start}
  <p class="note" style="margin-top:0.5rem">
    Day 1 is {longDate(draft.start)}, and the whole day counts. It closes when {longDate(addDays(draft.start, 7))} begins in {draft.zone.replaceAll('_', ' ')}.
  </p>
{/if}

<style>
  .two { display: grid; grid-template-columns: 1fr 1.4fr; gap: 0.8rem; }
  @media (max-width: 30rem) { .two { grid-template-columns: 1fr; gap: 0; } }
</style>
