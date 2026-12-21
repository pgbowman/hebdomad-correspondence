<script lang="ts">
  import { copyText, LONG_LINK, sound } from './util.ts'

  let { url, heading, body }: { url: string; heading: string; body: string } = $props()
  let status = $state<'idle' | 'copied' | 'manual'>('idle')
  let box: HTMLTextAreaElement | undefined = $state()
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function copy() {
    if (await copyText(url)) {
      status = 'copied'
      sound.play('done')
    }
    else {
      status = 'manual'
      box?.focus()
      box?.select()
    }
  }
  $effect(() => {
    void url
    status = 'idle'
  })
</script>

<div class="share">
  <h3>{heading}</h3>
  <p>{body}</p>
  <textarea class="linkbox" readonly bind:this={box} aria-label="Link" onfocus={(e) => e.currentTarget.select()}>{url}</textarea>
  <div class="row" style="margin-top:0.7rem">
    <button class="btn go" onclick={copy}><span class="key">A</span>{status === 'copied' ? 'Copied!' : 'Copy link'}</button>
    {#if canShare}<button class="btn" onclick={() => navigator.share({ url }).catch(() => {})}>Share…</button>{/if}
    <span class="count" class:over={url.length > LONG_LINK}>{url.length.toLocaleString()} characters</span>
  </div>
  {#if status === 'manual'}<p class="note" role="status">Copying was blocked. The link is selected above: copy it by hand.</p>{/if}
  {#if url.length > LONG_LINK}
    <p class="note">This link is long. Some apps cut long links short, so check that it opens after you send it.</p>
  {/if}
  <p class="note">A link is a snapshot of this copy. Links sent earlier do not change.</p>
</div>

<style>
  .share h3 { font-weight: 900; font-size: 1.3rem; margin-bottom: 0.2rem; }
  .share p { margin-bottom: 0.7rem; }
  .share .note { margin: 0.7rem 0 0; }
</style>
