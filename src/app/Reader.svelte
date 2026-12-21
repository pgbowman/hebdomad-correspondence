<script lang="ts">
  import { onMount } from 'svelte'
  import {
    cleanTags, contributionsOf, createContribution, dayOf, decodeLink, encodeLink, FORMS, HebError, inspect, lastDate,
    LIMITS, measureDraft, periodsOf, rootOf, statusOf, toSet, union,
    type Contribution, type Form, type Id, type Period, type Rec, type Target,
  } from '../engine/index.ts'
  import Editor from './Editor.svelte'
  import Lineage from './Lineage.svelte'
  import Scape from './Scape.svelte'
  import Rich from './Rich.svelte'
  import Share from './Share.svelte'
  import { fromHtml, plain } from './rich.ts'
  import {
    addDays, FORM_LOOK, formTitle, KINDS, initialOf, INVITATIONS, isPeriod, longDate, nameColor, nowSeconds, pathTo, roman,
    pasteText, readLinks, sameTarget, shortDate, snippet, sound, store, urlTo, weekday,
  } from './util.ts'

  let records = $state.raw<Map<Id, Rec>>(new Map())
  let problem = $state('')
  let now = $state(nowSeconds())
  let selectedId = $state<Id | null>(null)
  let dayFilter = $state<number | null>(null)
  let targets = $state.raw<Target[]>([])
  let form = $state<Form>('response')
  let tags = $state.raw<string[]>([])
  let newTag = $state('')
  let tagFilter = $state<string | null>(null)
  let html = $state('')
  let author = $state(store.get('heb.name'))
  let shared = $state<{ url: string; mine: boolean } | null>(null)
  let composeProblem = $state('')
  let fresh = $state<Id | null>(null)
  let editorKey = $state(0)
  let adding = $state(false)
  let addText = $state('')
  let pasteFailed = $state(false)
  let notice = $state('')
  // Responses this device has seen in other links to the same conversation, and that this link lacks.
  let remembered = $state.raw<Map<Id, Rec>>(new Map())

  const byTime = (a: Contribution, b: Contribution) => a.ts - b.ts || (a.id < b.id ? -1 : 1)
  const periods = $derived(periodsOf(records).sort((a, b) => b.generation - a.generation || (a.id < b.id ? -1 : 1)))
  const period = $derived(periods.find((p) => p.id === selectedId) ?? periods[0])
  const everything = $derived(contributionsOf(records).sort(byTime))
  const own = $derived(everything.filter((c) => c.period === period?.id))
  const carried = $derived((period?.opening ?? []).map((id) => records.get(id)).filter((r): r is Contribution => r?.kind === 'contribution').sort(byTime))
  const report = $derived(inspect(records))
  const status = $derived(period ? statusOf(period, now) : 'closed')
  const today = $derived(period ? dayOf(period, now) : 0)
  const has = (c: Contribution, tag: string) => (c.tags ?? []).some((t) => t.toLowerCase() === tag.toLowerCase())
  const shown = $derived(own.filter((c) => (dayFilter === null || c.day === dayFilter) && (tagFilter === null || has(c, tagFilter))))
  // A group's tags are simply the ones its responses already use, most used first.
  const groupTags = $derived.by(() => {
    const seen = new Map<string, { tag: string; n: number }>()
    for (const c of everything) for (const t of c.tags ?? []) {
      const hit = seen.get(t.toLowerCase())
      if (hit) hit.n++
      else seen.set(t.toLowerCase(), { tag: t, n: 1 })
    }
    return [...seen.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((x) => x.tag)
  })
  const offered = $derived([...groupTags, ...tags.filter((t) => !groupTags.some((g) => g.toLowerCase() === t.toLowerCase()))])
  const wholeNotes = $derived(everything.filter((c) => c.targets.some((t) => t.type === 'question' && t.period === period?.id)))
  const text = $derived(fromHtml(html).join('\n\n'))
  const draft = $derived(measureDraft(form, text))
  const draftKey = $derived(period ? `heb.draft.${period.id}` : '')
  const canFinish = $derived(!draft.over && draft.words > 0 && author.trim() !== '' && status === 'open')
  const children = $derived(period ? periods.filter((p) => p.parents.includes(period.id)) : [])
  const twins = (p: Period) => periods.filter((x) => x.generation === p.generation).length > 1

  // ---- what this device remembers ----
  // Every link opened here is added to a per-conversation memory on this device only,
  // so a reader who opens three reply links one after another can put them together with one tap.
  const memoryKey = () => { const p = periodsOf(records)[0]; return p ? `heb.seen.${rootOf(p)}` : '' }
  function syncMemory() {
    const key = memoryKey()
    remembered = new Map()
    if (!key) return
    let known = new Map<Id, Rec>()
    try {
      const saved = store.get(key)
      if (saved) known = decodeLink(saved).records
    } catch { /* a damaged memory is simply replaced */ }
    remembered = new Map([...known].filter(([id]) => !records.has(id)))
    try {
      const all = encodeLink(union(known, records))
      if (all.length <= LIMITS.linkPayloadChars) store.set(key, all)
    } catch { /* memory is a convenience; the page works without it */ }
  }
  function setRecords(next: Map<Id, Rec>) {
    records = next
    history.replaceState(null, '', pathTo('h/', encodeLink(next)))
    syncMemory()
  }
  function addRemembered() {
    const n = [...remembered.values()].filter((r) => r.kind === 'contribution').length
    setRecords(union(records, remembered))
    notice = n === 1 ? 'Added one response this device had seen.' : `Added ${n} responses this device had seen.`
    sound.play('done')
  }
  function forgetRemembered() {
    const key = memoryKey()
    if (key) store.set(key, encodeLink(records))
    remembered = new Map()
  }

  // ---- adding replies that arrived as links ----
  const incoming = $derived(readLinks(addText, records))
  const incomingNew = $derived(incoming.found.filter((f) => f.status === 'new').length)
  async function pasteInto() {
    const text = await pasteText()
    pasteFailed = text === null
    if (text) addText = (addText.trim() === '' ? '' : addText.trimEnd() + '\n') + text + '\n'
  }
  function openAdd() { targets = []; shared = null; addText = ''; pasteFailed = false; adding = true; sound.play('pick') }
  function addLinks() {
    const before = contributionsOf(records).length
    setRecords(incoming.all)
    const n = contributionsOf(records).length - before
    notice = n === 1 ? 'Added one response.' : n > 1 ? `Added ${n} responses.` : 'Added.'
    adding = false
    addText = ''
    sound.play('done')
  }

  function load() {
    shared = null
    targets = []
    selectedId = null
    try {
      records = decodeLink(location.hash).records
      problem = ''
      notice = ''
      syncMemory()
    } catch (e) {
      records = new Map()
      problem = e instanceof HebError ? e.message : 'This link could not be opened.'
    }
  }

  onMount(() => {
    load()
    addEventListener('hashchange', load)
    const tick = setInterval(() => (now = nowSeconds()), 30_000)
    return () => {
      removeEventListener('hashchange', load)
      clearInterval(tick)
    }
  })

  const countOn = (day: number) => own.filter((c) => c.day === day).length
  const notesFor = (index: number) =>
    everything.filter((c) => c.targets.some((t) => t.type === 'paragraph' && t.period === period?.id && t.index === index))
  const answersTo = (id: Id) => everything.filter((c) => c.targets.some((t) => t.type === 'contribution' && t.id === id))
  const nameOf = (p: Period) => `Hebdomad ${roman(p.generation)}${twins(p) && p.title ? ` “${p.title}”` : ''}`

  function where(c: Contribution): string {
    const p = records.get(c.period)
    return isPeriod(p) ? `${nameOf(p)} · Day ${c.day}` : `Day ${c.day}`
  }

  function describe(t: Target): { label: string; quote: string; go?: () => void } {
    if (t.type === 'contribution') {
      const c = records.get(t.id)
      if (c?.kind !== 'contribution') return { label: 'a response that is not in this copy', quote: '' }
      return { label: `${c.author}, ${where(c)}`, quote: snippet(plain(c.text), 14), go: () => jump(c.period, `c-${c.id}`) }
    }
    const p = records.get(t.period)
    if (!isPeriod(p)) return { label: 'an essay that is not in this copy', quote: '' }
    const of = p.id === period?.id ? '' : ` of ${nameOf(p)}`
    if (t.type === 'question') return { label: `the whole piece${of}`, quote: '', go: () => jump(p.id, 'top') }
    return { label: `paragraph ${t.index + 1}${of}`, quote: snippet(plain(p.paragraphs[t.index] ?? ''), 14), go: () => jump(p.id, `p-${t.index}`) }
  }

  function jump(periodId: Id, anchor: string) {
    sound.play('tap')
    if (document.getElementById(anchor) === null && isPeriod(records.get(periodId))) pick(periodId)
    requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }

  function pick(id: Id) {
    selectedId = id
    dayFilter = null
    tagFilter = null
    targets = []
    shared = null
  }

  function respond(t: Target) {
    shared = null
    adding = false
    composeProblem = ''
    if (targets.some((x) => sameTarget(x, t))) return
    sound.play('pick')
    if (targets.length === 0) {
      form = 'response'
      tags = []
      newTag = ''
      html = store.get(draftKey)
      editorKey++
    }
    targets = [...targets, t]
  }

  function finish() {
    if (!period) return
    composeProblem = ''
    try {
      const c = createContribution({ period, author, form, text, targets, tags, now: nowSeconds() })
      const next = union(records, toSet(c))
      const payload = encodeLink(next)
      setRecords(next)
      store.set('heb.name', author.trim())
      store.set(draftKey, '')
      shared = { url: urlTo('h/', payload), mine: true }
      fresh = c.id
      html = ''
      targets = []
      dayFilter = null
      tagFilter = null
      sound.play('done')
    } catch (e) {
      composeProblem = e instanceof HebError ? `This could not be finished (${e.detail || e.message}).` : 'Something went wrong.'
    }
  }

  function shareCopy() {
    targets = []
    adding = false
    sound.play('pick')
    shared = { url: urlTo('h/', encodeLink(records)), mine: false }
  }
  const toggleTag = (t: string) => {
    const on = tags.some((x) => x.toLowerCase() === t.toLowerCase())
    if (on) tags = tags.filter((x) => x.toLowerCase() !== t.toLowerCase())
    else if (tags.length < LIMITS.tags) tags = [...tags, t]
    sound.play('tap')
  }
  const addTag = () => {
    const [t] = cleanTags([newTag.slice(0, LIMITS.tagChars)])
    newTag = ''
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) toggleTag(groupTags.find((g) => g.toLowerCase() === t.toLowerCase()) ?? t)
  }
  const close = () => { targets = []; shared = null; adding = false; sound.play('back') }
</script>

{#snippet letter(c: Contribution, isCarried: boolean)}
  {@const target = { type: 'contribution', id: c.id } as Target}
  {@const answers = answersTo(c.id)}
  {@const look = FORM_LOOK[c.form]}
  <article class="letter card" class:fresh={fresh === c.id} id="c-{c.id}">
    <header>
      <span class="avatar" style="background:{nameColor(c.author)}">{initialOf(c.author)}</span>
      <span class="who"><b>{c.author}</b><small data-test="where">{where(c)}</small></span>
      {#if c.form !== 'response'}<span class="badge" style="background:{look?.color}"><i>{look?.glyph}</i>{formTitle(c.form)}</span>{/if}
    </header>
    {#if isCarried}<p class="tag" style="margin-bottom:0.5rem">Carried forward from {where(c)}</p>{/if}
    {#each c.targets as t (JSON.stringify(t))}
      {@const about = describe(t)}
      <p class="reto">
        ↩ In reply to {#if about.go}<button class="link inline" onclick={about.go}>{about.label}</button>{:else}{about.label}{/if}{#if about.quote}: “{about.quote}”{/if}
      </p>
    {/each}
    <div class="body"><Rich text={c.text} /></div>
    {#if c.tags?.length}
      <p class="tags">{#each c.tags as t (t)}<button class="tag hash" class:lit={tagFilter?.toLowerCase() === t.toLowerCase()} onclick={() => { tagFilter = tagFilter?.toLowerCase() === t.toLowerCase() ? null : t; sound.play('tap') }}>{t}</button>{/each}</p>
    {/if}
    <footer class="no-print">
      {#if answers.length > 0}
        <span class="note">Answered by {#each answers as a, k (a.id)}{k > 0 ? ', ' : ''}<button class="link inline" onclick={() => jump(a.period, `c-${a.id}`)}>{a.author}</button>{/each}</span>
      {/if}
      <span class="spacer"></span>
      {#if status === 'open'}
        <button class="btn small" onclick={() => respond(target)}>
          {targets.length > 0 && !targets.some((x) => sameTarget(x, target)) ? 'Also answer this' : 'Reply'}
        </button>
      {/if}
    </footer>
  </article>
{/snippet}

{#if problem}
  <section class="narrow card">
    <h1 class="big">This link could not be opened.</h1>
    <p class="sub" style="margin-top:0.6rem">{problem}</p>
    <p style="margin-top:1rem"><a class="btn" href={pathTo('')}>Go home</a></p>
  </section>
{:else if !period}
  <section class="narrow card">
    <h1 class="big">A response without its essay.</h1>
    <p class="sub" style="margin-top:0.6rem">
      This link holds {everything.length === 1 ? 'one response' : `${everything.length} responses`} but not the essay.
      Paste the link to the essay as well, and you will read them in place.
    </p>
    <p style="margin-top:1rem"><a class="btn go" href={pathTo('combine/', location.hash.slice(1))}>Add the essay link</a></p>
  </section>
{:else}
  <article id="top" class:lifted={targets.length > 0 || shared !== null}>
    <header class="hero card">
      <div class="art"><Scape seed={period.id} low /></div>
      <div class="inner">
        <p class="eyebrow"><span class="gen">{roman(period.generation)}</span> Hebdomad {roman(period.generation)}{#if period.title}&ensp;·&ensp;{period.title}{/if}</p>
        <h1 class="big">{period.question}</h1>
        <p class="byline">
          <span class="avatar small" style="background:{nameColor(period.convenor)}">{initialOf(period.convenor)}</span>
          {period.convenor} · {longDate(period.start)} to {longDate(lastDate(period))} · {period.zone.replaceAll('_', ' ')}
        </p>
        {#if period.parents.length > 0 || children.length > 0}
          <p class="kin" data-test="kin">
            {#if period.parents.length > 0}
              {period.parents.length > 1 ? 'Convened from' : 'Split from'}
              {#each period.parents as id (id)}
                {@const parent = records.get(id)}
                {#if isPeriod(parent)}<button class="btn small" onclick={() => pick(id)}>← {nameOf(parent)}</button>
                {:else}<span class="tag">an earlier Hebdomad, not in this copy</span>{/if}
              {/each}
            {/if}
            {#if children.length > 0}
              Continued in
              {#each children as child (child.id)}<button class="btn small" onclick={() => pick(child.id)}>{nameOf(child)} →</button>{/each}
            {/if}
          </p>
        {/if}
        {#if periods.length > 1 || period.parents.length > 0}
          <section class="gens" aria-label="Generations">
            <div class="scroll"><Lineage {periods} selected={period.id} onpick={pick} /></div>
          </section>
        {/if}
      </div>
    </header>

    <ol class="week" aria-label="The seven days">
      {#each [1, 2, 3, 4, 5, 6, 7] as d (d)}
        {@const date = addDays(period.start, d - 1)}
        <li>
          <button class:today={status === 'open' && d === today} class:on={dayFilter === d} class:past={status === 'closed' || (status === 'open' && d < today)}
            aria-pressed={dayFilter === d} onclick={() => { dayFilter = dayFilter === d ? null : d; sound.play('tap') }}>
            <span class="d">Day {d}</span>
            <span class="n" aria-label="{countOn(d)} responses">{countOn(d) || '·'}</span>
            <span class="w">{weekday(date)} {shortDate(date)}</span>
          </button>
        </li>
      {/each}
    </ol>
    <p class="note status">
      {#if status === 'open'}Today is Day {today}.
      {:else if status === 'upcoming'}This opens on {longDate(period.start)}. You can read now and respond then.
      {:else}This closed after {longDate(lastDate(period))}. It stays readable, and anyone can start the next Hebdomad from it.{/if}
      {own.length === 1 ? 'One response' : `${own.length} responses`} in this copy.
      {#if dayFilter !== null}Showing Day {dayFilter} only. <button class="link inline" onclick={() => (dayFilter = null)}>Show all</button>{/if}
    </p>

    {#if report.missing.length > 0}
      <p class="warn" style="margin-top:0.8rem">
        {report.missing.length === 1 ? 'One item is' : `${report.missing.length} items are`} referred to here but not included in this copy.
        If someone sent you a link that has {report.missing.length === 1 ? 'it' : 'them'}, use “Add replies” below.
      </p>
    {/if}
    {#if notice}<p class="good" role="status" data-test="notice">{notice}</p>{/if}
    {#if remembered.size > 0}
      {@const n = [...remembered.values()].filter((r) => r.kind === 'contribution').length}
      <div class="memory card no-print" data-test="memory">
        <p><b>{n === 1 ? 'One more response' : `${n} more responses`}</b> to this conversation {n === 1 ? 'was' : 'were'} opened on this device in other links. {n === 1 ? 'It is' : 'They are'} not in this link.</p>
        <div class="row" style="margin-top:0.6rem">
          <button class="btn go small" onclick={addRemembered}>Show {n === 1 ? 'it' : 'them'} here too</button>
          <button class="link inline" onclick={forgetRemembered}>Forget {n === 1 ? 'it' : 'them'}</button>
        </div>
      </div>
    {/if}

    <section class="essay card" aria-label="Essay">
      {#each period.paragraphs as paragraph, i (i)}
        {@const notes = notesFor(i)}
        {@const target = { type: 'paragraph', period: period.id, index: i } as Target}
        {@const chosen = targets.some((x) => sameTarget(x, target))}
        <div class="para" class:sel={chosen} id="p-{i}">
          {#if status === 'open'}
            <button class="num no-print" title="Respond to paragraph {i + 1}"
              aria-label="{targets.length > 0 && !chosen ? 'Also answer' : 'Respond to'} paragraph {i + 1}" onclick={() => respond(target)}>{i + 1}</button>
          {:else}<span class="num" aria-hidden="true">{i + 1}</span>{/if}
          <div class="text">
            <Rich text={paragraph} />
            {#if notes.length > 0}
              <span class="marks no-print">
                {#each notes as c (c.id)}
                  <button class="chip" onclick={() => jump(c.period, `c-${c.id}`)} title="{c.form === 'response' ? 'Response' : formTitle(c.form)} by {c.author}" aria-label="{c.form === 'response' ? 'Response' : formTitle(c.form)} by {c.author}">
                    <span class="avatar small" style="background:{nameColor(c.author)}">{initialOf(c.author)}</span>
                  </button>
                {/each}
              </span>
            {/if}
          </div>
        </div>
      {/each}
      <footer class="whole no-print">
        {#if status === 'open'}
          <button class="btn small" onclick={() => respond({ type: 'question', period: period.id })}>Respond to the whole piece</button>
          <span class="note">or tap a paragraph number to answer just that paragraph.</span>
        {/if}
        {#if wholeNotes.length > 0}
          <span class="marks" data-test="whole">
            {#each wholeNotes as c (c.id)}
              <button class="chip" onclick={() => jump(c.period, `c-${c.id}`)} aria-label="Response to the whole piece by {c.author}" title="Response to the whole piece by {c.author}">
                <span class="avatar small" style="background:{nameColor(c.author)}">{initialOf(c.author)}</span>
              </button>
            {/each}
          </span>
        {/if}
      </footer>
    </section>

    {#if carried.length > 0 || (period.opening?.length ?? 0) > 0}
      <section class="letters" aria-label="Carried forward">
        <h2 class="h">Carried forward <span class="tag">{carried.length} of {period.opening?.length ?? 0} in this copy</span></h2>
        {#each carried as c (c.id)}{@render letter(c, true)}{/each}
      </section>
    {/if}

    <section class="letters own" aria-label="Correspondence">
      <h2 class="h">Correspondence</h2>
      {#if groupTags.length > 0}
        <p class="tags filter no-print" data-test="group-tags">
          {#each groupTags as t (t)}
            <button class="tag hash" class:lit={tagFilter?.toLowerCase() === t.toLowerCase()} aria-pressed={tagFilter?.toLowerCase() === t.toLowerCase()}
              onclick={() => { tagFilter = tagFilter?.toLowerCase() === t.toLowerCase() ? null : t; sound.play('tap') }}>{t}</button>
          {/each}
          {#if tagFilter !== null}<button class="link inline" onclick={() => (tagFilter = null)}>Show all</button>{/if}
        </p>
      {/if}
      {#if shown.length === 0}
        <p class="note">{dayFilter === null && tagFilter === null ? 'No responses yet. Be the first.' : 'Nothing here matches in this copy.'}</p>
      {/if}
      {#each shown as c (c.id)}{@render letter(c, false)}{/each}
    </section>
  </article>

  {#if targets.length > 0}
    <div class="sheet" role="region" aria-label="Write a response">
      <div class="in">
        <div class="context">
          {#each targets as t (JSON.stringify(t))}
            {@const about = describe(t)}
            <p class="reto">
              <span>Answering {about.label}{#if about.quote}: “{about.quote}”{/if}</span>
              {#if targets.length > 1}<button class="link inline" onclick={() => (targets = targets.filter((x) => !sameTarget(x, t)))} aria-label="Remove {about.label}">Remove</button>{/if}
            </p>
          {/each}
        </div>
        {#key editorKey}
          <Editor {html} label={INVITATIONS[form] ?? 'Your response'} onchange={(h) => { html = h; store.set(draftKey, h) }} />
        {/key}
        <details class="more" open={form !== 'response' || tags.length > 0}>
          <summary>Kind and tags <span class="note">optional</span></summary>
          <div class="forms" role="radiogroup" aria-label="Kind of response">
            {#each KINDS as f (f)}
              <button role="radio" aria-checked={form === f} class:on={form === f} style="--c:{FORM_LOOK[f]?.color}"
                onclick={() => { form = form === f ? 'response' : f; sound.play('tap') }}>
                <i>{FORM_LOOK[f]?.glyph}</i>{formTitle(f)}
              </button>
            {/each}
          </div>
          {#if form !== 'response'}<p class="note" style="margin-top:0.4rem">{INVITATIONS[form]} Tap it again to remove the kind.</p>{/if}
          <div class="tagrow" aria-label="Tags">
            {#each offered as t (t)}
              {@const on = tags.some((x) => x.toLowerCase() === t.toLowerCase())}
              <button class="tag hash" class:lit={on} aria-pressed={on} disabled={!on && tags.length >= LIMITS.tags} onclick={() => toggleTag(t)}>{t}</button>
            {/each}
            <input class="newtag" bind:value={newTag} placeholder={groupTags.length ? 'New tag' : 'Add a tag for this group'} aria-label="New tag" maxlength={LIMITS.tagChars}
              disabled={tags.length >= LIMITS.tags} autocapitalize="off"
              onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }} />
            <button class="btn small" disabled={newTag.trim() === '' || tags.length >= LIMITS.tags} onclick={addTag}>Add tag</button>
          </div>
        </details>
        <div class="meter" class:over={draft.over} style="margin-top:0.6rem"><span style="width:{Math.min(100, (draft.words / draft.limit) * 100)}%"></span></div>
        <div class="foot">
          <span class="count" class:over={draft.over} aria-live="polite" data-test="draft-count">
            {draft.words} of {draft.limit} words{#if draft.over} · {draft.words - draft.limit} over{/if}
          </span>
          <input class="name" bind:value={author} placeholder="Your name or pseudonym" aria-label="Your name or pseudonym" maxlength={LIMITS.nameChars} autocomplete="name" />
          <button class="btn" onclick={close}><span class="key">B</span>Close</button>
          <button class="btn go" disabled={!canFinish} onclick={finish}><span class="key">A</span>Finish</button>
        </div>
        {#if composeProblem}<p class="warn" role="alert" style="margin-top:0.6rem">{composeProblem}</p>{/if}
      </div>
    </div>
  {:else if adding}
    <div class="sheet" role="region" aria-label="Add replies">
      <div class="in">
        <h2 class="addh">Add replies you were sent</h2>
        <p class="note">Each person who replies sends their own link. Paste one or several here, or a whole message, and they join this page.</p>
        <div class="row" style="margin:0.6rem 0">
          <button class="btn" onclick={pasteInto}>Paste</button>
          {#if pasteFailed}<span class="note">Tap in the box and paste there.</span>{/if}
        </div>
        <textarea id="add-links" class="linkbox" rows="3" bind:value={addText} aria-label="Links or messages" placeholder="Paste here" autocapitalize="off" spellcheck="false"></textarea>
        {#if incoming.found.length > 0}
          <ul class="incoming">
            {#each incoming.found as f (f.link)}
              <li class:bad={f.status === 'bad' || f.status === 'other'} class:dim={f.status === 'same'}>{f.status === 'new' ? '✓' : f.status === 'same' ? '=' : '!'} {f.text}</li>
            {/each}
          </ul>
        {:else if addText.trim() !== ''}
          <p class="note" style="margin-top:0.5rem">There is no Hebdomad link in that text.</p>
        {/if}
        <div class="row" style="margin-top:0.8rem">
          <button class="btn go" disabled={incomingNew === 0} onclick={addLinks}>Add to this page</button>
          <button class="btn" onclick={close}>Close</button>
        </div>
      </div>
    </div>
  {:else if shared}
    <div class="sheet" role="region" aria-label="Share">
      <div class="in">
        <Share url={shared.url}
          heading={shared.mine ? 'Your response is ready!' : 'Share this page'}
          body={shared.mine
            ? 'Paste the link wherever the conversation is happening, or send it directly. Nothing has been posted.'
            : 'This link carries everything you see on this page. Nothing has been posted.'} />
        <div class="row" style="margin-top:0.8rem"><button class="btn" onclick={close}><span class="key">B</span>Close</button></div>
      </div>
    </div>
  {:else}
    <nav class="dock" aria-label="Actions">
      <div class="in">
        {#if status === 'open'}
          <button class="btn go" onclick={() => respond({ type: 'question', period: period.id })}>Respond</button>
        {/if}
        <button class="btn" onclick={shareCopy}>Share</button>
        <button class="btn" onclick={openAdd}>Add replies</button>
        <span class="spacer"></span>
        <a class="btn blue" href={pathTo('next/', encodeLink(records))} onclick={() => sound.play('pick')}><span class="key">＋</span>Next Hebdomad</a>
      </div>
    </nav>
  {/if}
{/if}

<style>
  article.lifted { padding-bottom: 32rem; }
  .hero { padding: 0; overflow: hidden; }
  .hero .art { height: clamp(8rem, 22vw, 12.5rem); }
  .hero .inner { padding: 1.3rem 1.6rem 1.4rem; }
  .hero .big { margin: 0.6rem 0 0.9rem; max-width: 44rem; }
  .gen { display: inline-grid; place-items: center; min-width: 1.8rem; height: 1.8rem; padding: 0 0.4rem; border-radius: 999px; background: var(--frost); color: #fff; letter-spacing: 0; margin-right: 0.4rem; }
  .byline { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; color: var(--soft); font-size: 0.875rem; font-weight: 700; }
  .kin { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.9rem; font-weight: 800; font-size: 0.875rem; }
  .gens { margin-top: 1rem; border-top: 1px solid var(--line); }
  .gens .scroll { overflow-x: auto; padding: 1rem 0.2rem 0; }
  :global(.btn.small) { min-height: 2.3rem; padding: 0.35rem 0.9rem; font-size: 0.8125rem; }
  .inline { min-height: 0; padding: 0; display: inline; font-size: inherit; }
  .spacer { flex: 1; }

  .week { display: grid; grid-template-columns: repeat(7, 1fr); margin: 0.9rem 0 0; background: var(--panel); border: 1px solid var(--line); border-radius: var(--r); overflow: hidden; }
  .week li + li { border-left: 1px solid var(--line); }
  .week button { width: 100%; border: 0; background: none; display: grid; justify-items: center; padding: 0.5rem 0.2rem 0.45rem; cursor: pointer; border-bottom: 3px solid transparent; }
  .week .d { font-size: 0.625rem; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase; color: var(--soft); }
  .week .n { font-family: var(--serif); font-size: 1.3rem; line-height: 1.25; }
  .week .w { font-size: 0.6875rem; font-weight: 700; color: var(--soft); white-space: nowrap; }
  .week button.past { background: var(--panel-2); }
  .week button.today { border-bottom-color: var(--frost); }
  .week button.today .d { color: var(--blue); }
  .week button.on { background: #e3ecf5; }
  .status { margin-top: 0.6rem; }

  .essay { margin-top: 1.4rem; padding: 1.8rem 1.6rem 1.2rem 0.6rem; }
  .para { display: grid; grid-template-columns: 2.6rem minmax(0, 40rem); scroll-margin-top: 1rem; border-left: 3px solid transparent; padding: 0 0 0 0.2rem; border-radius: 2px; }
  .para + .para { margin-top: 1.05rem; }
  .para.sel { border-left-color: var(--frost); background: #f1f5fa; }
  .num { justify-self: center; align-self: start; margin-top: 0.15rem; width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 0; background: none; display: grid; place-items: center; font-size: 0.75rem; font-weight: 800; color: #a3aec0; }
  button.num { cursor: pointer; }
  button.num:hover, .para.sel .num { background: #e3ecf5; color: var(--blue); }
  .text { font-family: var(--serif); font-size: 1.25rem; line-height: 1.62; }
  .para { position: relative; }
  .text .marks { position: absolute; left: 0.45rem; top: 2.2rem; display: grid; gap: 0.1rem; }
  .whole .marks { display: inline-flex; gap: 0.2rem; }
  .chip { border: 0; background: none; padding: 0.15rem; border-radius: 50%; cursor: pointer; display: inline-grid; }
  .whole { display: flex; align-items: center; gap: 0.7rem; flex-wrap: wrap; margin: 1.5rem 0 0 2.8rem; padding-top: 1rem; border-top: 1px solid var(--line); }
  .whole .marks { margin-left: auto; }

  .letters { display: grid; gap: 0.7rem; max-width: 46rem; }
  .letter { scroll-margin-top: 1rem; }
  .letter.fresh { animation: pop 0.35s ease-out; border-color: var(--frost-2); box-shadow: 0 0 0 3px #d9ebf0; }
  .letter header { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
  .who { display: grid; line-height: 1.2; margin-right: auto; }
  .who small { color: var(--soft); font-weight: 800; font-size: 0.75rem; }
  .reto { font-size: 0.8125rem; font-weight: 700; color: var(--soft); line-height: 1.45; margin-bottom: 0.3rem; }
  .body { margin-top: 0.6rem; font-family: var(--serif); font-size: 1.125rem; line-height: 1.58; }
  .letter footer { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; margin-top: 0.7rem; }
  .tags { display: flex; gap: 0.35rem; flex-wrap: wrap; align-items: center; margin-top: 0.7rem; }
  .tags.filter { margin: 0 0 0.3rem; }
  button.tag { cursor: pointer; min-height: 1.9rem; font-family: var(--font); }
  button.tag.lit { background: var(--frost); border-color: var(--frost); color: #fff; }
  button.tag:disabled { opacity: 0.4; cursor: not-allowed; }

  .context .reto { display: flex; justify-content: space-between; gap: 1rem; border-left: 3px solid var(--frost); padding-left: 0.7rem; margin-bottom: 0.6rem; }
  .more { margin-top: 0.7rem; }
  .more summary { cursor: pointer; font-weight: 800; font-size: 0.875rem; min-height: 2.2rem; display: flex; align-items: center; gap: 0.5rem; }
  .more summary::before { content: '+'; width: 1.3rem; height: 1.3rem; border-radius: 50%; background: var(--panel-2); border: 1px solid var(--line); display: grid; place-items: center; font-size: 0.85rem; }
  .more[open] summary::before { content: '−'; }
  .more summary::-webkit-details-marker { display: none; }
  .forms { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.3rem 0 0; }
  .forms button { border: 1px solid var(--line); border-radius: 999px; background: var(--panel); font-weight: 800; font-size: 0.8125rem; padding: 0.2rem 0.75rem 0.2rem 0.25rem; min-height: 2.2rem; display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; }
  .forms button i { font-style: normal; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-size: 0.8rem; }
  .forms button.on { background: var(--c); border-color: var(--c); color: #fff; }
  .forms button.on i { background: rgb(255 255 255 / 0.28); }
  .tagrow { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; margin-top: 0.6rem; }
  .newtag { flex: 0 1 13rem; width: auto; padding: 0.35rem 0.7rem; font-size: 0.875rem; }
  .foot { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; margin-top: 0.6rem; }
  .foot .name { flex: 1 1 11rem; min-width: 9rem; }
  .foot .count { min-width: 7.5rem; }
  .addh { font-family: var(--serif); font-weight: 500; font-size: 1.4rem; margin-bottom: 0.3rem; }
  .incoming { display: grid; gap: 0.3rem; margin-top: 0.6rem; font-weight: 700; font-size: 0.9375rem; }
  .incoming li.bad { color: var(--red); }
  .incoming li.dim { color: var(--soft); }
  .good { margin-top: 0.8rem; background: #e9f1e4; border: 1px solid #cddcc3; border-radius: var(--r); padding: 0.7rem 1rem; font-weight: 700; font-size: 0.9375rem; }
  .memory { margin-top: 0.8rem; background: #eef3f9; border-color: #cfdbea; font-size: 0.9375rem; }

  @media (max-width: 40rem) {
    .week .w { display: none; }
    .hero .inner { padding: 1.1rem; }
    .essay { padding: 1.2rem 1rem 1rem 0.2rem; }
    .para { grid-template-columns: 2.1rem minmax(0, 1fr); }
    .text { font-size: 1.125rem; }
    .whole { margin-left: 2.2rem; }
  }
</style>
