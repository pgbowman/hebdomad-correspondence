<script lang="ts">
  import Scape from './Scape.svelte'
  import { demoRecords, extractLinks, pathTo, sound } from './util.ts'
  import { encodeLink } from '../engine/index.ts'

  const demo = demoRecords()
  const demoHref = pathTo('h/', encodeLink(demo.set))
  let pasted = $state('')
  let opening = $state(false)
  const found = $derived(extractLinks(pasted)[0])

  const uses = [
    ['A reading group', 'One passage a week, with the replies beside the paragraph they answer.'],
    ['A family decision', 'Where to move, which school, how to care for a parent. Everyone writes once, and properly.'],
    ['A real debate', 'Two people and one question. Each new week carries forward only what is still in dispute.'],
    ['Feedback on a draft', 'Send 360 words, and get the responses back paragraph by paragraph.'],
    ['A class seminar', 'The teacher sends the prompt, the students reply, and the teacher brings the replies together.'],
    ['A team decision', 'One page proposing it, a week of written objections, and then a decision.'],
    ['Planning a trip', 'One plan, everyone adds or objects, and next week starts from the improved plan.'],
    ['Letters between friends', 'One question a week, each week growing out of the last.'],
  ]
</script>

<section>
  <div class="banner">
    <div class="art"><Scape seed="hebdomad-home-3" low /></div>
    <div class="words">
      <h1 class="big">A Seven-Day Conversation, Carried in a Link</h1>
      <p class="sub topics">One Question and a Short Essay. <span>*</span> A Week to Answer. <span>*</span> No Accounts, and Nobody in the Middle.</p>
      <div class="row" style="margin-top:1.1rem">
        <a class="btn go" href={pathTo('create/')} onclick={() => sound.play('pick')}>Start a Hebdomad</a>
        <a class="btn" href={demoHref} onclick={() => sound.play('pick')}>Read an example from 1787</a>
      </div>
    </div>
  </div>

  <article class="letter card">
    <h2>The Thread and Its Last Day</h2>
    <p class="topics">What This Is. <span>*</span> Why Nothing Online Is Ever Finished. <span>*</span> Brutus and Publius in the Newspapers.</p>
    <p>
      Hebdomad is a way to have one good conversation in writing. You ask a question and write a short essay. The
      people you send it to have seven days to answer. Then it closes, and you have something worth keeping.
    </p>
    <p>
      You have probably been in the other kind. A thread stays open, and anyone can come back to it, and perhaps that
      seems like a virtue. But nobody writes their best thought for a thread with no last day. They write their fastest
      one. A week later it has been buried anyway, under whatever came next, in a place owned by someone who decides
      whether it still exists.
    </p>
    <p>
      In October of 1787 a writer calling himself Brutus published an essay in a New York newspaper. He argued that a
      republic as large as the United States could not stay free. Five weeks later another writer, calling himself
      Publius, took up the same question in another paper and came to the opposite conclusion. Neither could edit what
      he had printed, or take it back. Perhaps that is part of why we still read them.
    </p>

    <h2>A Group of Seven</h2>
    <p class="topics">The Word Hebdomad. <span>*</span> One Question and 360 Words. <span>*</span> A Link You Can Send Anywhere.</p>
    <p>
      The Greeks had a word, <i>hebdomas</i>, for a group of seven, and so for a week. Solon once divided a whole human
      life into ten of them, seven years to each. We can’t say why seven seems the right size for so many things. But a
      week is long enough to think about a question, and short enough that you still remember what was asked.
    </p>
    <p>
      And so a Hebdomad begins with you: one question, and a short essay of 360 words at most. Everyone you send it
      to has seven days to answer. Then it closes.
    </p>

    <figure>
      <span class="step">1</span>
      <div>
        <figcaption><b>You write a question and a short essay.</b> You get a link.</figcaption>
        <div class="mock">
          <div class="page"><i class="q"></i><i></i><i></i><i class="short"></i></div>
          <span class="arrow">→</span>
          <span class="pill">7.hebdomad.io/h/#H1.kJx2…</span>
        </div>
      </div>
    </figure>

    <p>
      There is nothing to join, for you or for the people you write to. No account, no app, no password. The
      conversation doesn’t live on our computers, or on anyone’s. It lives in the link itself, every word of it packed
      into the address. You send that link however you already talk to people.
    </p>

    <figure>
      <span class="step">2</span>
      <div>
        <figcaption><b>You send the link anywhere.</b></figcaption>
        <div class="mock"><span class="chip">Email</span><span class="chip">Group chat</span><span class="chip">A forum</span><span class="chip">A newsletter</span></div>
      </div>
    </figure>

    <h2>Replies in the Margin</h2>
    <p class="topics">Answering a Single Paragraph. <span>*</span> Five Links Become One Page.</p>
    <p>
      Whoever opens it sees your essay. They tap the paragraph they want to answer, or answer the whole piece, and
      write. Then they get a link of their own, which holds your essay and their reply, and they send it back.
    </p>

    <figure>
      <span class="step">3</span>
      <div>
        <figcaption><b>They reply, and send their own link back.</b></figcaption>
        <div class="mock">
          <div class="page"><i class="q"></i><i></i><i class="hit"></i><i class="short"></i></div>
          <span class="arrow">→</span>
          <span class="pill">…/h/#R1.9fQa…</span>
        </div>
      </div>
    </figure>

    <p>
      If five people reply, you receive five links. It sounds like a nuisance, and at first perhaps it is. But paste
      them in and they become one page: the essay once, with every reply beside the paragraph it answers, the way
      readers used to write in the margins of a borrowed book.
    </p>

    <figure>
      <span class="step">4</span>
      <div>
        <figcaption><b>You paste the links you were sent and read it all together.</b></figcaption>
        <div class="mock">
          <span class="stack"><span class="pill">#R1.9fQa…</span><span class="pill">#R1.m3Tz…</span></span>
          <span class="arrow">→</span>
          <div class="page"><i class="q"></i><i></i><i class="hit"></i><i class="hit two"></i></div>
        </div>
      </div>
    </figure>

    <h2>The Second Week</h2>
    <p class="topics">What Is Worth Carrying Forward. <span>*</span> Nothing Lost, and Nothing to Reread.</p>
    <p>
      After seven days, if there is more to say, anyone can open the next seven. They choose which replies are worth
      carrying forward, for not all of them will be, and they write a new opening. The second week links back to the
      first, so nothing is lost. But nothing has to be reread, either. You begin each week from the best of the last
      one, and not from the bottom of a long thread.
    </p>

    <figure>
      <span class="step">5</span>
      <div>
        <figcaption><b>The next seven days start from the best of the last.</b></figcaption>
        <div class="mock gens"><span class="node">I</span><span class="line"></span><span class="node on">II</span><span class="line faint"></span><span class="node ghost">III</span></div>
      </div>
    </figure>

    <h2>What It Costs</h2>
    <p class="topics">No Taking It Back. <span>*</span> Not a Secret. <span>*</span> What Our Server Can See.</p>
    <p>
      You should know what this costs. A link can’t be edited or taken back, by you or by us. Anyone you send it to can
      read it and pass it on, so it isn’t secret. Names are whatever people type. In this sense it is closer to a
      newspaper in 1787 than to a message you can delete. Write what you would be willing to sign.
    </p>
    <p>
      You should also know what we can see, which is very little. Our server can tell that someone opened this page.
      It can’t tell what they read or wrote, because that part of a link never leaves the device it was opened on.
    </p>
    <p>
      The example below is the argument between Brutus and Publius, in their own words. Read it, and answer it if you
      like. Or ask a question of your own, and send it to the three people whose answers you would most like to read.
      Three hundred and sixty words is not much to write.
    </p>
    <p class="sign">The Management</p>
    <p class="ps">
      P.S. It is free, and there is nothing to sign up for. We don’t ask for your email address, because we have
      nowhere to keep it.
    </p>
    <p class="row cta">
      <a class="btn go" href={pathTo('create/')} onclick={() => sound.play('pick')}>Start a Hebdomad</a>
      <a class="btn" href={demoHref} onclick={() => sound.play('pick')}>Read the example from 1787</a>
    </p>
  </article>

  <ul class="tiles" aria-label="What would you like to do?">
    <li class="wide">
      <a class="tile demo pop" href={demoHref} onclick={() => sound.play('pick')}>
        <span class="art"><Scape seed={demo.period.id} /></span>
        <span class="body">
          <span class="eyebrow">An example · Brutus and Publius, 1787</span>
          <strong>{demo.period.question}</strong>
          <span class="note">Every word is theirs. The arrangement is ours.</span>
        </span>
      </a>
    </li>
    <li>
      <a class="tile pop" style="animation-delay:0.05s" href={pathTo('create/')} onclick={() => sound.play('pick')}>
        <span class="art"><Scape seed="start-a-hebdomad" /></span>
        <span class="body"><strong>Start a Hebdomad</strong><span class="note">One question, 360 words, seven days</span></span>
      </a>
    </li>
    <li>
      <a class="tile pop" style="animation-delay:0.1s" href={pathTo('combine/')} onclick={() => sound.play('pick')}>
        <span class="art"><Scape seed="combine-links-2" /></span>
        <span class="body"><strong>Bring replies together</strong><span class="note">Got several links? Read them as one conversation</span></span>
      </a>
    </li>
    <li>
      <button class="tile pop" style="animation-delay:0.15s" onclick={() => { opening = true; sound.play('tap') }}>
        <span class="art"><Scape seed="open-a-link-5" /></span>
        <span class="body"><strong>Open a link</strong><span class="note">Paste one somebody sent you</span></span>
      </button>
    </li>
  </ul>

  <h2 class="h">What a Week Is Good For</h2>
  <ul class="uses">
    {#each uses as [title, text] (title)}
      <li class="card"><b>{title}</b><span>{text}</span></li>
    {/each}
  </ul>
</section>

{#if opening}
  <div class="sheet" role="dialog" aria-label="Open a link">
    <div class="in">
      <label for="open" style="margin-top:0">Paste a Hebdomad link</label>
      <input id="open" bind:value={pasted} placeholder="https://…/h/#H1.…" autocomplete="off" autocapitalize="off" spellcheck="false" />
      <div class="row" style="margin-top:0.9rem">
        {#if found}<a class="btn go" href={pathTo('h/', found)}>Open it</a>
        {:else if pasted.trim() !== ''}<span class="note">There is no Hebdomad link in that text.</span>{/if}
        <button class="btn" onclick={() => { opening = false; sound.play('back') }}>Close</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .banner { position: relative; min-height: clamp(19rem, 46vw, 25rem); border-radius: 18px; overflow: hidden; border: 1px solid var(--line); }
  .banner .art { position: absolute; inset: 0; }
  .words { position: relative; padding: clamp(1.3rem, 4vw, 2.6rem); max-width: 42rem; }
  .words .sub { margin-top: 0.7rem; color: var(--ink); max-width: 31rem; font-size: 1.125rem; }

  .letter { max-width: 44rem; margin: 1.2rem auto 0; padding: clamp(1.4rem, 5vw, 3rem) clamp(1.2rem, 6vw, 3.4rem); font-family: var(--serif); font-size: 1.25rem; line-height: 1.62; }
  .letter > p + p, .letter > figure + p { margin-top: 1.05em; }
  .letter > .topics + p { margin-top: 0; }
  .letter h2 { font-family: var(--serif); font-weight: 500; font-size: 1.6rem; line-height: 1.2; margin-top: 2.2rem; }
  .letter h2:first-child { margin-top: 0; }
  .sign { font-style: italic; margin-top: 1.6em !important; }
  .ps { font-size: 0.92em; color: var(--soft); }
  .cta { margin-top: 1.6rem !important; font-family: var(--font); font-size: 1rem; }
  .topics { font-style: italic; color: var(--soft); }
  .topics span { font-style: normal; padding: 0 0.15em; }
  .letter .topics { font-size: 1.0625rem; line-height: 1.5; margin: 0.35rem 0 1rem; }
  .words .topics { font-family: var(--serif); color: var(--ink); }
  figure { margin: 1.5rem 0; display: grid; grid-template-columns: auto 1fr; gap: 0.9rem; align-items: start; background: var(--panel-2); border: 1px solid var(--line); border-radius: var(--r); padding: 1rem 1.1rem; font-family: var(--font); }
  .step { width: 2rem; height: 2rem; border-radius: 50%; background: var(--frost); color: #fff; display: grid; place-items: center; font-weight: 900; font-size: 0.95rem; }
  figcaption { font-size: 1rem; line-height: 1.4; font-weight: 600; color: var(--soft); }
  figcaption b { color: var(--ink); font-weight: 800; }
  .mock { display: flex; align-items: center; gap: 0.7rem; flex-wrap: wrap; margin-top: 0.8rem; }
  .page { width: 6.2rem; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 0.55rem 0.6rem; display: grid; gap: 0.32rem; }
  .page i { display: block; height: 0.3rem; border-radius: 2px; background: var(--line); }
  .page i.q { height: 0.42rem; width: 70%; background: var(--ink); }
  .page i.short { width: 55%; }
  .page i.hit { background: var(--frost-2); }
  .page i.hit.two { background: var(--purple); }
  .arrow { color: var(--soft); font-weight: 900; }
  .pill, .chip { border-radius: 999px; padding: 0.3rem 0.8rem; font-size: 0.8125rem; font-weight: 800; }
  .pill { background: var(--ink); color: #eceff4; font-family: ui-monospace, Menlo, monospace; font-weight: 600; font-size: 0.75rem; }
  .chip { background: var(--panel); border: 1px solid var(--line); color: var(--soft); }
  .stack { display: grid; gap: 0.3rem; }
  .gens .node { width: 2.4rem; height: 2.4rem; border-radius: 50%; background: var(--ink); color: #fff; display: grid; place-items: center; font-weight: 900; font-size: 0.8rem; }
  .gens .node.on { background: var(--frost); }
  .gens .node.ghost { background: none; border: 2px dashed #b9c3d3; color: #9aa6b8; }
  .gens .line { width: 2.2rem; height: 3px; background: #c3ccda; border-radius: 2px; }
  .gens .line.faint { background: none; border-top: 3px dashed #c3ccda; height: 0; }
  .gens { gap: 0.3rem; }

  .tiles { display: grid; grid-template-columns: 1.6fr 1fr 1fr 1fr; gap: 0.9rem; margin-top: 1.4rem; }
  .tile { width: 100%; height: 100%; padding: 0; border: 1px solid var(--line); border-radius: var(--r); background: var(--panel); overflow: hidden; display: grid; grid-template-rows: 6.5rem 1fr; text-align: left; text-decoration: none; color: var(--ink); cursor: pointer; transition: transform 0.12s, box-shadow 0.12s; }
  .tile:hover { transform: translateY(-3px); box-shadow: 0 10px 24px rgb(46 52 64 / 0.12); }
  .tile .art { display: block; overflow: hidden; }
  .tile .body { display: grid; gap: 0.3rem; align-content: start; padding: 0.9rem 1rem 1.1rem; }
  .tile strong { font-family: var(--serif); font-weight: 500; font-size: 1.3rem; line-height: 1.2; text-wrap: balance; }

  .uses { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.7rem; }
  .uses li { display: grid; gap: 0.25rem; align-content: start; font-size: 0.9375rem; }
  .uses b { font-family: var(--serif); font-weight: 500; font-size: 1.2rem; }
  .uses span { color: var(--soft); font-weight: 600; line-height: 1.45; }
  @media (max-width: 54rem) { .tiles { grid-template-columns: 1fr 1fr; } .wide { grid-column: 1 / -1; } }
  @media (max-width: 34rem) { .letter { font-size: 1.125rem; } figure { grid-template-columns: 1fr; } }
</style>
