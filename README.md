# Hebdomad Correspondence

A discussion board carried entirely by links.

Hebdomad is a way to have one good conversation in writing. You ask a
question and write a short essay. The people you send it to have seven
days to answer. Then it closes, and you have something worth keeping.

You have probably been in the other kind. Nobody writes their best thought
for a thread with no last day. They write their fastest one. Here you get
a link and send it however you already talk to people. Others reply and
get links of their own. Paste the links together and you read the whole
conversation on one page. After seven days, the next seven can start from
whatever was worth keeping.

There is no server behind it, no accounts and no database. Everything a
link carries sits after the `#`, which browsers do not send to a web
server. A running copy is at <https://7.hebdomad.io>.

This is a personal project, kept up when there is time. It was built with
[Claude](https://claude.com/claude-code), Anthropic's coding assistant.

![The reading room](screenshots/03-reading-room.png)

## What you get

- One finished conversation, where a thread would have trailed off.
- Nothing to join. No account, no app, no password, for you or for the
  people you write to.
- It goes wherever a link goes: email, a group chat, a forum, a newsletter.
- Responses to a single paragraph, to another response, or to the whole
  piece.
- Several links, or a whole pasted message, read together as one page.
- Links that mend themselves when a mail program wraps them or a site adds
  text to the end.
- Generations: continue, branch, or bring branches together into the next
  seven days, choosing what to carry forward.
- Optional kinds of response and tags that belong to the group.
- Nobody in the middle. The server never receives what people write, and
  if the site goes down and comes back, every link still works.

## What it costs

A link is a snapshot. Once it has been sent it can't be changed or taken
back, by the writer or by anyone else. Anyone who has it can read it and
pass it on, so nothing here is secret. Names are whatever the writer
typed, and nothing is verified. In this sense it is closer to a newspaper
in 1787 than to a message you can delete. Essays and responses are held to
360 words, which is perhaps the only discipline the thing imposes.

## Run it

    npm install
    npm test            # unit tests for the format, packing and combining
    npm run typecheck
    npm run build       # writes dist/, plain static files
    npm run serve       # file server for dist/ on 127.0.0.1:4179
    npm run e2e         # browser checks in Chromium and WebKit
    npm run measure     # link lengths for the sample exchange

`dist/` can be hosted on any static file host. The running copy is on
Cloudflare, built from this repository on every push (`wrangler.jsonc`,
`public/_headers`). `scripts/site.mjs` is a small server for hosting it
yourself instead. It adds the same security headers and keeps a visit log
of pages opened (time, page, country, a daily-salted visitor mark,
referring page, browser), with no addresses stored. What people write
never reaches either.

## What is here

| File | Job |
|---|---|
| `src/engine/records.ts` | The two record kinds, their canonical bytes, IDs and validation |
| `src/engine/codec.ts` | Records to link and back: pack, compress, check, encode |
| `src/engine/dictionary.ts` | The built-in word list for codec version 1 (frozen) |
| `src/engine/merge.ts` | Combining (set union) and the health report |
| `src/engine/clock.ts` | The seven-day clock in a named time zone |
| `src/engine/words.ts` | The word-count rule |
| `src/engine/create.ts` | Making periods, successors and contributions |
| `src/engine/limits.ts` | Every limit on untrusted input |
| `fixtures/demo.ts` | A labeled sample essay and three replies by fictional people |

`FORMAT.md` describes the link format and the merge rules.

## Measured link lengths

Full URL length in characters, for the demonstration exchange (essay 322
words; replies 99, 93 and 143 words). "Plain JSON" is the same records as
JSON in base64, for comparison.

| Link | This format | Plain JSON |
|---|---:|---:|
| Invitation: essay alone | 1,146 | 2,883 |
| One reply, carrying the essay | 1,501 | 3,983 |
| One reply alone (essay at a fixed address) | 480 | 1,132 |
| The second reply alone | 443 | 1,036 |
| Reply to both, alone | 652 | 1,478 |
| Three replies, essay at a fixed address | 1,260 | 3,582 |
| Whole exchange: essay and three replies | 2,253 | 6,434 |

On prose the word list was not written for (six passages of Mill's *On
Liberty*), a 300-word essay came to 1,065–1,170 characters and a 95-word
reply to 441–486. The word list saved 11% there, against about 18% on the
sample text. `scripts/independent.ts` repeats that check on any text file.

## The pages

Five static pages, built with Vite and Svelte: `/` home, `/create/`,
`/h/` reading room and composer, `/next/` start the next Hebdomad,
`/combine/`. The look uses the Nord palette, light only, with a landscape
or seascape drawn for each Hebdomad from its ID (`Scape.svelte`, no image
files). The essay reads as one continuous piece. Sounds are off until the
♪ button turns them on.

A response can answer a paragraph (tap its number), another response, or
the whole piece. Choosing a kind is optional: the default kind is
`response`. A writer can add up to four tags; a group's tags are the ones
its responses already use, and they are offered to the next writer.

Writing uses [Lexxy](https://github.com/basecamp/lexxy), Basecamp's editor
(MIT), with uploads, tables, code, headings, highlight and underline hidden.
What you write is converted to plain text with a few marks (`**bold**`,
`*italic*`, `~~struck~~`, `[words](https://…)`, `> ` quotes, `- ` and `1. `
lists) and rendered element by element. No HTML is stored in a link or
inserted into the page. See `src/app/rich.ts`.

Generations: **Next Hebdomad** asks where the new one comes from (one parent
continues or branches, several convene), which responses to carry forward,
and for a new opening essay. The new period records its parents and its
opening collection, so it always links back to what it split from. Carried
responses keep their original label, for example "Hebdomad I · Day 3".
Combining never starts a new generation.

    npm run build       # writes dist/
    npm run serve       # plain file server for dist/ on 127.0.0.1:4179
    npm run e2e         # browser checks in Chromium and WebKit (add -- --shots for screenshots)
    npm run typecheck

`scripts/e2e.ts` runs against the production build in separate browser
contexts with empty storage: the first exchange (invite, two independent
replies, combine, reply to both), then continue to II carrying two of three
responses, branch a second II, combine the branches, and convene III from
both. The checks pass in Playwright's Chromium and WebKit.

## The example

The example on the home page is real. The essay is cut from "Brutus" No. 1
(18 October 1787) and the replies from The Federalist No. 10
(`fixtures/federalist.ts`). The source texts are in `fixtures/sources/`,
and a unit test checks that every passage is a word-for-word run from
them. The pairing of passages and the tags are ours, and a note inside the
example says so.

## Not done, not tested

- The automated browser checks run in Playwright's Chromium and WebKit. It has also been used by hand in Safari on an iPad. It has not been tried on a phone or in Firefox.
- Browsers may count words slightly differently. Limits are exact when
  writing and 10% looser when reading, so a valid reply is never refused
  elsewhere; this has not been checked across real browsers.
- No editions, video embeds, `.heb` files,
  fixed-address publication or local library. A draft reply and your name
  are remembered in the browser; nothing else is.
- Whether any particular chat or forum keeps a long link intact is untested.
- Names are self-asserted and anyone with a link can read it. By design.

## License

The code is under the MIT license (`LICENSE`). The format description in
`FORMAT.md` is dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), so anyone
may write a compatible reader or writer. The editor is
[Lexxy](https://github.com/basecamp/lexxy) (MIT). The fonts are Nunito and
Newsreader (SIL Open Font License). The 1787 texts are in the public
domain.
