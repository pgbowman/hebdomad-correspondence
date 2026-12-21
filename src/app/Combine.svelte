<script lang="ts">
  import { contributionsOf, encodeLink, inspect, periodsOf } from '../engine/index.ts'
  import Share from './Share.svelte'
  import { pasteText, pathTo, readLinks, sound, urlTo } from './util.ts'

  let pasted = $state(location.hash.length > 1 ? urlTo('h/', location.hash.slice(1)) + '\n\n' : '')
  let pasteFailed = $state(false)

  const read = $derived(readLinks(pasted, null))
  const usable = $derived(read.found.filter((f) => f.status === 'new' || f.status === 'same'))
  const payload = $derived(usable.length > 0 ? encodeLink(read.all) : '')
  const essays = $derived(periodsOf(read.all).length)
  const replies = $derived(contributionsOf(read.all).length)
  const missing = $derived(inspect(read.all).missing.length)
  const count = (n: number, one: string, many: string) => (n === 1 ? `one ${one}` : `${n} ${many}`)
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

  async function paste() {
    const text = await pasteText()
    pasteFailed = text === null
    if (text) {
      pasted = (pasted.trim() === '' ? '' : pasted.trimEnd() + '\n') + text + '\n'
      sound.play('pick')
    }
  }
</script>

<section class="narrow">
  <p class="eyebrow">Bring replies together</p>
  <h1 class="big" style="margin-top:0.3rem">Got more than one link? Read them as one conversation.</h1>
  <p class="sub" style="margin-top:0.5rem">
    Each person who replies sends their own link. Paste the links here, in any order, and you will see the essay once with
    everyone's replies in place.
  </p>

  <h2 class="h"><span class="n">1</span> Paste what you were sent</h2>
  <p class="note">You can paste a whole message or several at once. The links are picked out for you.</p>
  <div class="row" style="margin:0.6rem 0">
    <button class="btn" onclick={paste}>Paste</button>
    {#if pasteFailed}<span class="note">Your browser would not hand over the clipboard. Tap in the box and paste there.</span>{/if}
  </div>
  <textarea id="links" class="linkbox" rows="6" bind:value={pasted} aria-label="Links or messages" autocapitalize="off" spellcheck="false"
    placeholder="Paste here"></textarea>

  {#if read.found.length > 0}
    <h2 class="h"><span class="n">2</span> What we found</h2>
    <ol class="found">
      {#each read.found as f (f.link)}
        <li class="card" class:bad={f.status === 'bad' || f.status === 'other'} class:dim={f.status === 'same'}>
          <span class="mark" aria-hidden="true">{f.status === 'new' ? '✓' : f.status === 'same' ? '=' : '!'}</span>
          <span>{f.text}</span>
        </li>
      {/each}
    </ol>
  {:else if pasted.trim() !== ''}
    <p class="warn" style="margin-top:0.7rem">There is no Hebdomad link in that text. A link looks like <b>7.hebdomad.io/h/#H1…</b></p>
  {/if}

  {#if payload}
    <h2 class="h"><span class="n">3</span> Read it</h2>
    <div class="card pop">
      <p style="font-weight:800" data-test="combined">
        {cap(count(essays, 'essay', 'Hebdomads'))} and {count(replies, 'response', 'responses')}, together.
      </p>
      {#if missing > 0}
        <p class="note" style="margin-top:0.4rem">{cap(count(missing, 'reply mentions', 'replies mention'))} something that is not in these links. Everything still opens, and the page says what is missing.</p>
      {/if}
      <p style="margin-top:0.9rem"><a class="btn go" href={pathTo('h/', payload)}>Read them together</a></p>
      <details style="margin-top:1rem">
        <summary>Send the whole conversation to someone</summary>
        <div style="margin-top:0.7rem">
          <Share url={urlTo('h/', payload)} heading="One link with everything" body="This is a new link. The ones you pasted stay as they were, and nothing has been posted." />
        </div>
      </details>
    </div>
  {/if}
</section>

<nav class="dock" aria-label="Actions">
  <div class="in">
    {#if payload}<a class="btn go" href={pathTo('h/', payload)}>Read them together</a>{/if}
    <span class="spacer"></span>
    <a class="btn" href={pathTo('')}>Back</a>
  </div>
</nav>

<style>
  .found { display: grid; gap: 0.5rem; }
  .found li { display: grid; grid-template-columns: auto 1fr; gap: 0.8rem; align-items: center; font-weight: 700; }
  .mark { width: 1.9rem; height: 1.9rem; border-radius: 50%; background: var(--frost); color: #fff; display: grid; place-items: center; font-weight: 900; font-size: 0.875rem; }
  .found li.dim { color: var(--soft); }
  .found li.dim .mark { background: var(--line); color: var(--soft); }
  .found li.bad { background: #f6e7e4; border-color: #e6c4c1; }
  .found li.bad .mark { background: var(--red); }
  summary { cursor: pointer; font-weight: 800; font-size: 0.9375rem; color: var(--blue); }
  .spacer { flex: 1; }
</style>
