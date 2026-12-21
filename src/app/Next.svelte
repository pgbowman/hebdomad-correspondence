<script lang="ts">
  // Starting the next Hebdomad: choose what it comes from, choose what to carry forward, write the new opening.
  import {
    contributionsOf, createSuccessor, decodeLink, encodeLink, HebError, periodsOf, toSet,
    type Contribution, type Id, type Period, type Rec,
  } from '../engine/index.ts'
  import PeriodForm, { blankDraft, essayOf, type PeriodDraft } from './PeriodForm.svelte'
  import Share from './Share.svelte'
  import { plain } from './rich.ts'
  import { FORM_LOOK, formTitle, initialOf, isPeriod, LONG_LINK, nameColor, pathTo, roman, snippet, sound, store, urlTo, withAncestors } from './util.ts'

  let records = new Map<Id, Rec>()
  let problem = $state('')
  try {
    records = decodeLink(location.hash).records
  } catch (e) {
    problem = e instanceof HebError ? e.message : 'This link could not be opened.'
  }
  const periods = periodsOf(records).sort((a, b) => a.generation - b.generation || (a.id < b.id ? -1 : 1))
  const all = contributionsOf(records).sort((a, b) => a.ts - b.ts)
  const latest = periods[periods.length - 1]

  let from = $state<Id[]>(latest ? [latest.id] : [])
  let picked = $state<Id[]>([])
  let carryEssays = $state(true)
  let draft = $state<PeriodDraft>(blankDraft({ question: latest?.question ?? '' }))
  let payload = $state('')
  let failure = $state('')

  const parents = $derived(periods.filter((p) => from.includes(p.id)))
  const generation = $derived(parents.length ? 1 + Math.max(...parents.map((p) => p.generation)) : 0)
  const kind = $derived(parents.length > 1 ? 'Convene' : parents.length === 1 && periods.some((p) => p.parents.includes(parents[0]!.id)) ? 'Branch' : 'Continue')
  const essay = $derived(essayOf(draft))
  const chosen = $derived(all.filter((c) => picked.includes(c.id)))
  const unanswered = $derived([...new Set(chosen.flatMap((c) => c.targets).flatMap((t) => (t.type === 'contribution' ? [t.id] : [])))]
    .filter((id) => !picked.includes(id) && records.get(id)?.kind === 'contribution'))
  const carriedSet = $derived(toSet(...(carryEssays ? withAncestors(records, parents) : []), ...chosen))
  const carriedSize = $derived(carriedSet.size ? encodeLink(carriedSet).length : 0)
  const fullSize = records.size ? encodeLink(records).length : 0
  const ready = $derived(essay.ready && parents.length > 0)

  const label = (p: Period) => `Hebdomad ${roman(p.generation)}`
  const whereOf = (c: Contribution) => {
    const p = records.get(c.period)
    return isPeriod(p) ? `${label(p)} · Day ${c.day}` : `Day ${c.day}`
  }
  const toggle = (list: Id[], id: Id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const edit = () => { payload = '' }

  function open() {
    failure = ''
    try {
      const next = createSuccessor(parents, { ...draft, essay: essay.text, opening: picked })
      payload = encodeLink(toSet(next, ...(carryEssays ? withAncestors(records, parents) : []), ...chosen))
      store.set('heb.name', draft.convenor.trim())
      sound.play('done')
      requestAnimationFrame(() => document.getElementById('made')?.scrollIntoView({ behavior: 'smooth' }))
    } catch (e) {
      failure = e instanceof HebError ? `This could not be opened (${e.detail || e.message}).` : 'Something went wrong.'
    }
  }
</script>

{#if problem || !latest}
  <section class="narrow card">
    <h1 class="big">Nothing to continue from.</h1>
    <p class="sub" style="margin-top:0.6rem">{problem || 'Open a Hebdomad first, then choose Next Hebdomad.'}</p>
    <p style="margin-top:1rem"><a class="btn" href={pathTo('')}>Go home</a></p>
  </section>
{:else}
  <section class="narrow">
    <p class="eyebrow">Next Hebdomad</p>
    <h1 class="big" style="margin-top:0.3rem">Seven new days, carrying only what matters.</h1>

    <h2 class="h"><span class="n">1</span>Where does it come from?</h2>
    <ul class="parents">
      {#each periods as p (p.id)}
        <li>
          <button class="parent card" class:picked={from.includes(p.id)} aria-pressed={from.includes(p.id)}
            onclick={() => { from = toggle(from, p.id); edit(); sound.play('tap') }}>
            <span class="numeral">{roman(p.generation)}</span>
            <span><b>{p.title || snippet(p.question, 7)}</b><small>{p.convenor} · {all.filter((c) => c.period === p.id).length} responses</small></span>
            <span class="check" aria-hidden="true">{from.includes(p.id) ? '✓' : ''}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if parents.length > 0}
      <p class="result card pop" data-test="result">
        <span class="numeral big-n">{roman(generation)}</span>
        <span><b>{kind}: this will be Hebdomad {roman(generation)}.</b>
          <small>It links back to {parents.map(label).join(' and ')}. {parents.length > 1 ? 'Two or more parents make a convening.' : 'Pick a second one to convene from both.'}</small></span>
      </p>
    {:else}
      <p class="warn">Pick at least one Hebdomad to continue from.</p>
    {/if}

    <h2 class="h"><span class="n">2</span>What do you carry forward?</h2>
    <p class="note">Tap the responses worth keeping. The rest stay behind in the earlier links, where they can always be found again.</p>
    <div class="row" style="margin:0.7rem 0">
      <button class="btn small" onclick={() => { picked = all.map((c) => c.id); edit() }}>All</button>
      <button class="btn small" onclick={() => { picked = []; edit() }}>None</button>
      <span class="count" data-test="picked">{picked.length} of {all.length} carried</span>
    </div>
    <ul class="pick">
      {#each all as c (c.id)}
        <li>
          <button class="choice card" class:picked={picked.includes(c.id)} aria-pressed={picked.includes(c.id)}
            onclick={() => { picked = toggle(picked, c.id); edit(); sound.play('tap') }}>
            <span class="avatar" style="background:{nameColor(c.author)}">{initialOf(c.author)}</span>
            <span class="what">
              <b>{c.author} {#if c.form !== 'response'}<span class="badge" style="background:{FORM_LOOK[c.form]?.color}"><i>{FORM_LOOK[c.form]?.glyph}</i>{formTitle(c.form)}</span>{/if}{#each c.tags ?? [] as t (t)}<span class="tag hash">{t}</span>{/each}</b>
              <small>{whereOf(c)}</small>
              <span class="gist">{snippet(plain(c.text), 24)}</span>
            </span>
            <span class="check" aria-hidden="true">{picked.includes(c.id) ? '✓' : ''}</span>
          </button>
        </li>
      {/each}
    </ul>
    {#if all.length === 0}<p class="note">There are no responses in this copy yet, so there is nothing to carry.</p>{/if}
    {#if unanswered.length > 0}
      <p class="warn" style="margin-top:0.7rem">
        {unanswered.length === 1 ? 'One chosen response answers' : 'Some chosen responses answer'} something you are leaving behind.
        <button class="link inline" onclick={() => { picked = [...picked, ...unanswered]; edit() }}>Carry what they answer too</button>
      </p>
    {/if}
    <label class="switch">
      <input type="checkbox" bind:checked={carryEssays} onchange={edit} />
      <span>Carry the earlier {withAncestors(records, parents).length === 1 ? 'essay' : 'essays'} too, so readers can step back through the generations</span>
    </label>
    <div class="size card">
      <div class="meter" class:over={carriedSize > LONG_LINK}><span style="width:{fullSize ? Math.min(100, (carriedSize / fullSize) * 100) : 0}%"></span></div>
      <p class="count" style="margin-top:0.4rem">Carried material: about {carriedSize.toLocaleString()} characters of link. The whole conversation so far is {fullSize.toLocaleString()}.</p>
    </div>

    <h2 class="h"><span class="n">3</span>The new opening</h2>
    <div class="card">
      <PeriodForm bind:draft onedit={edit} essayLabel="The opening essay: a synthesis, a narrower question or a new direction" />
    </div>

    {#if failure}<p class="warn" role="alert" style="margin-top:1rem">{failure}</p>{/if}
    {#if payload}
      <div class="card pop" id="made" style="margin-top:1rem">
        <Share url={urlTo('h/', payload)} heading="Hebdomad {roman(generation)} is open!"
          body="Send this link to start the new seven days. The earlier links stay exactly as they were. Nothing has been posted." />
        <p style="margin-top:0.8rem"><a class="btn blue" href={pathTo('h/', payload)}>Enter Hebdomad {roman(generation)}</a></p>
      </div>
    {/if}
  </section>

  <nav class="dock" aria-label="Actions">
    <div class="in">
      <button class="btn go" disabled={!ready} onclick={open}><span class="key">A</span>Open Hebdomad {generation ? roman(generation) : ''}</button>
      {#if !ready}<span class="note">Needs a parent, a question, an essay and a name.</span>{/if}
      <span class="spacer"></span>
      <a class="btn" href={pathTo('h/', location.hash.slice(1))}><span class="key">B</span>Back</a>
    </div>
  </nav>
{/if}

<style>
  .parents, .pick { display: grid; gap: 0.6rem; }
  .parent, .choice { width: 100%; border: 0; text-align: left; cursor: pointer; display: grid; grid-template-columns: auto 1fr 2rem; gap: 0.9rem; align-items: center; }
  .choice { align-items: start; }
  .parent small, .choice small, .result small { display: block; color: var(--soft); font-weight: 700; font-size: 0.8125rem; }
  .numeral { min-width: 2.6rem; height: 2.6rem; padding: 0 0.5rem; border-radius: 999px; background: var(--ink); color: var(--bg); display: grid; place-items: center; font-weight: 900; }
  .result { display: grid; grid-template-columns: auto 1fr; gap: 1rem; align-items: center; margin-top: 0.7rem; background: #e8f1f5; }
  .big-n { background: var(--frost); color: #fff; min-width: 3.4rem; height: 3.4rem; font-size: 1.4rem; }
  .check { width: 2rem; height: 2rem; border-radius: 50%; border: 3px solid var(--line); display: grid; place-items: center; font-weight: 900; color: #fff; }
  .picked .check { background: var(--cyan); border-color: var(--cyan); }
  .what { display: grid; gap: 0.15rem; }
  .what b { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  .gist { color: var(--soft); font-size: 0.9375rem; line-height: 1.4; margin-top: 0.25rem; }
  .switch { display: flex; gap: 0.7rem; align-items: center; margin-top: 1rem; font-size: 0.9375rem; cursor: pointer; }
  .switch input { width: 1.4rem; height: 1.4rem; flex: 0 0 auto; accent-color: var(--cyan); }
  .size { margin-top: 0.8rem; }
  .inline { min-height: 0; padding: 0; display: inline; font-size: inherit; }
</style>
