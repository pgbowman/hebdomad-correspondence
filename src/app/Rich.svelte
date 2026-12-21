<script lang="ts">
  import { parseBlocks, type Inline } from './rich.ts'
  let { text }: { text: string } = $props()
  const blocks = $derived(parseBlocks(text))
</script>

{#snippet run(nodes: Inline[])}
  {#each nodes as n, i (i)}
    {#if n.t === 'text'}{n.v}
    {:else if n.t === 'b'}<strong>{@render run(n.c)}</strong>
    {:else if n.t === 'i'}<em>{@render run(n.c)}</em>
    {:else if n.t === 's'}<s>{@render run(n.c)}</s>
    {:else if n.t === 'a'}<a href={n.href} target="_blank" rel="noopener noreferrer">{@render run(n.c)}</a>{/if}
  {/each}
{/snippet}

<div class="rich">
  {#each blocks as b, i (i)}
    {#if b.t === 'ul'}<ul>{#each b.lines as l, k (k)}<li>{@render run(l)}</li>{/each}</ul>
    {:else if b.t === 'ol'}<ol>{#each b.lines as l, k (k)}<li>{@render run(l)}</li>{/each}</ol>
    {:else if b.t === 'quote'}<blockquote>{#each b.lines as l, k (k)}{#if k > 0}<br />{/if}{@render run(l)}{/each}</blockquote>
    {:else}<p>{#each b.lines as l, k (k)}{#if k > 0}<br />{/if}{@render run(l)}{/each}</p>{/if}
  {/each}
</div>

<style>
  .rich { display: grid; gap: 0.7rem; }
  .rich ul, .rich ol { padding-left: 1.4rem; display: grid; gap: 0.2rem; }
  .rich ul { list-style: disc; }
  .rich ol { list-style: decimal; }
  .rich blockquote { margin: 0; padding-left: 0.9rem; border-left: 4px solid var(--cyan); color: var(--soft); }
  .rich strong { font-weight: 900; }
</style>
