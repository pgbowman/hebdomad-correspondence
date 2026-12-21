<script lang="ts">
  import Home from './Home.svelte'
  import Create from './Create.svelte'
  import Reader from './Reader.svelte'
  import Combine from './Combine.svelte'
  import Next from './Next.svelte'
  import { BASE, initialOf, nameColor, pathTo, sound, store } from './util.ts'

  const path = location.pathname.slice(BASE.length)
  const page = path.startsWith('create') ? 'create' : path.startsWith('combine') ? 'combine' : path.startsWith('next') ? 'next' : path.startsWith('h') ? 'h' : 'home'
  let soundOn = $state(sound.on)
  const me = store.get('heb.name')

  function toggleSound() {
    soundOn = !soundOn
    sound.on = soundOn
    sound.play('pick')
  }
</script>

<div class="page">
  <header class="top">
    {#if me}<span class="avatar" style="background:{nameColor(me)}" title={me}>{initialOf(me)}</span>{/if}
    <a class="brand" href={pathTo('')}>HEBDOMAD</a>
    <span class="motto">Seven days at a time</span>
    <span class="spacer"></span>
    <button class="round" onclick={toggleSound} aria-pressed={soundOn} aria-label="Sound {soundOn ? 'on' : 'off'}" title="Sound {soundOn ? 'on' : 'off'}">{soundOn ? '♪' : '∅'}</button>
    {#if page !== 'home'}<a class="round" href={pathTo('')} aria-label="Home" title="Home">⌂</a>{/if}
  </header>
  <main>
    {#if page === 'create'}<Create />{:else if page === 'combine'}<Combine />{:else if page === 'next'}<Next />{:else if page === 'h'}<Reader />{:else}<Home />{/if}
  </main>
</div>
