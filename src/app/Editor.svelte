<script lang="ts">
  // Basecamp's Lexxy editor (MIT), with files, tables and code turned off.
  // A plain text box stands in if the editor will not start or the writer prefers it.
  import '@37signals/lexxy'
  import '@37signals/lexxy/stylesheets/lexxy.css'
  import { onMount } from 'svelte'
  import { fromHtml } from './rich.ts'

  let { html = '', hint = '', label, tall = false, onchange }: {
    html?: string; hint?: string; label: string; tall?: boolean; onchange: (html: string) => void
  } = $props()
  let el: (HTMLElement & { value: string }) | undefined = $state()
  let plain = $state(false)
  let plainText = $state('')
  let latest = html

  const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const toHtml = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`).join('')
  const emit = (h: string) => { latest = h; onchange(h) }

  function usePlain() {
    plainText = fromHtml(latest).join('\n\n')
    plain = true
  }
  function useRich() {
    plain = false
    // The editor element is made again; fill it once it exists.
    requestAnimationFrame(() => fill(latest))
  }
  function fill(start: string) {
    if (!el || !start) return
    try {
      el.value = start
    } catch {
      el.addEventListener('lexxy:initialize', () => { try { if (el) el.value = start } catch { /* stays empty */ } }, { once: true })
    }
  }
  const changed = () => { if (el) emit(el.value ?? '') }
  // iPad Safari does not always put the cursor in an empty editor on a tap, so a tap anywhere on it asks for focus.
  function wake(event: Event) {
    if (!el || (event.target as HTMLElement).closest('lexxy-toolbar, button, input, a')) return
    const box = el.querySelector<HTMLElement>('.lexxy-editor__content')
    if (box && document.activeElement !== box) (el as HTMLElement & { focus: () => void }).focus()
  }

  onMount(() => {
    fill(html)
    // If the editor has not produced a box to type in, fall back to plain text.
    const check = setTimeout(() => { if (!plain && !el?.querySelector('[contenteditable="true"]')) usePlain() }, 2500)
    return () => clearTimeout(check)
  })
</script>

{#if plain}
  <textarea class:tall aria-label={label} bind:value={plainText} oninput={() => emit(toHtml(plainText))} rows={tall ? 12 : 5}
    placeholder="Leave a blank line between paragraphs."></textarea>
{:else}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <lexxy-editor bind:this={el} class:tall aria-label={label} onclick={wake} {@attach (node: HTMLElement) => { node.addEventListener('lexxy:change', changed); return () => node.removeEventListener('lexxy:change', changed) }}
    attachments="false" tables="false" code-blocks="false" inline-code="false" remote-images="false"></lexxy-editor>
{/if}
<p class="under">
  {#if hint}<span>{hint}</span>{/if}
  <button type="button" class="swap" onclick={() => (plain ? useRich() : usePlain())}>{plain ? 'Use the formatting editor' : 'Trouble typing? Use a plain text box'}</button>
</p>

<style>
  lexxy-editor {
    --lexxy-color-canvas: var(--panel); --lexxy-color-text: var(--ink); --lexxy-color-ink: var(--ink);
    --lexxy-color-ink-medium: var(--soft); --lexxy-color-ink-light: var(--soft); --lexxy-color-ink-lighter: var(--line);
    --lexxy-color-ink-lightest: var(--panel-2); --lexxy-color-accent-dark: var(--cyan); --lexxy-color-accent-medium: var(--cyan);
    --lexxy-font-base: var(--font); --lexxy-radius: 12px;
    display: block; background: var(--panel); font-weight: 600;
  }
  /* Only what Hebdomad can carry in a link: bold, italic, struck, links, quotes and lists. */
  lexxy-editor :global(:is(button[name='underline'], button[name='format'], button[name='highlight'], button[name='divider'], button[name='code'], button[name='table'], button[name='image'], button[name='file'])),
  lexxy-editor :global(.lexxy-editor__toolbar-dropdown:has(> button:is([name='format'], [name='highlight']))) { display: none !important; }
  lexxy-editor :global(.lexxy-editor__content) { min-height: 7rem; max-height: 38vh; overflow-y: auto; }
  lexxy-editor :global(:focus-visible) { animation: none; box-shadow: none; outline: none; }
  lexxy-editor { border: 1px solid #c3ccda; border-radius: 12px; }
  lexxy-editor:focus-within { border-color: var(--frost); }
  lexxy-editor :global(.lexxy-editor__content p + p) { margin-top: 0.7em; }
  lexxy-editor.tall :global(.lexxy-editor__content) { min-height: 16rem; max-height: none; }
  textarea { font-family: var(--serif); font-size: 1.125rem; line-height: 1.55; min-height: 8rem; }
  textarea.tall { min-height: 18rem; }
  .under { display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; justify-content: space-between; align-items: baseline; margin-top: 0.35rem; font-size: 0.8125rem; font-weight: 600; color: var(--soft); }
  .swap { border: 0; background: none; padding: 0.3rem 0; margin-left: auto; color: var(--blue); font-weight: 700; font-size: 0.8125rem; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
</style>
