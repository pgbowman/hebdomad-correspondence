<script lang="ts">
  import { createPeriod, encodeLink, HebError, toSet } from '../engine/index.ts'
  import PeriodForm, { blankDraft, essayOf, type PeriodDraft } from './PeriodForm.svelte'
  import Share from './Share.svelte'
  import { pathTo, sound, store, urlTo } from './util.ts'

  const saved = (() => {
    try { return JSON.parse(store.get('heb.create') || '{}') as Partial<PeriodDraft> } catch { return {} }
  })()
  let draft = $state<PeriodDraft>(blankDraft({ ...saved, start: undefined as unknown as string }))
  if (!draft.start) draft.start = blankDraft({ zone: draft.zone }).start
  let payload = $state('')
  let problem = $state('')
  const essay = $derived(essayOf(draft))

  function edited() {
    payload = ''
    const { start: _start, ...keep } = draft
    store.set('heb.create', JSON.stringify(keep))
  }

  function create() {
    problem = ''
    try {
      const period = createPeriod({ ...draft, essay: essay.text })
      payload = encodeLink(toSet(period))
      store.set('heb.name', draft.convenor.trim())
      sound.play('done')
    } catch (e) {
      problem = e instanceof HebError ? `This could not be made into an invitation (${e.detail}).` : 'Something went wrong.'
    }
  }
</script>

<section class="narrow">
  <p class="eyebrow">Start a Hebdomad</p>
  <h1 class="big" style="margin-top:0.3rem">One question, one short essay, seven days.</h1>
  <div class="card" style="margin-top:1.2rem">
    <PeriodForm bind:draft onedit={edited} />
  </div>
  {#if problem}<p class="warn" role="alert" style="margin-top:1rem">{problem}</p>{/if}
  {#if payload}
    <div class="card pop" style="margin-top:1rem">
      <Share url={urlTo('h/', payload)} heading="Your invitation is ready!"
        body="Send this link to the people you want to hear from. Nothing has been posted or published." />
      <p style="margin-top:0.8rem"><a href={pathTo('h/', payload)}>Open the reading room</a></p>
    </div>
  {/if}
</section>

<nav class="dock" aria-label="Actions">
  <div class="in">
    <button class="btn go" disabled={!essay.ready} onclick={create}><span class="key">A</span>Make the invitation link</button>
    {#if !essay.ready && !essay.over}<span class="note">Needs a question, an essay and a name.</span>{/if}
    <span class="spacer"></span>
    <a class="btn" href={pathTo('')}><span class="key">B</span>Back</a>
  </div>
</nav>
