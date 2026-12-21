# Format, codec version 1

This document is dedicated to the public domain under CC0 1.0.

## Records

There are two kinds. Each is a fixed-position list, encoded as CBOR.

    period        [0, root|null, [parents], generation, convenor, startDays,
                   zone, question, [paragraphs], extras]
    contribution  [1, period, day, ts, nonce, author, formCode, text,
                   [targets], extras]
    target        [0, period, index]   a paragraph (index from 0)
                  [1, contribution]    another contribution
                  [2, period]          the question as a whole

- `root` is null for the first period of a conversation; every successor
  carries the first period's ID. A paragraph is named by its period and its
  position, which is stable because a period never changes.
- `startDays` is the start date as days since 1970-01-01; `zone` is an IANA
  name. `ts` is seconds since the epoch from the writer's clock; `day` is 1–7.
- `formCode` is the position in: question, annotation, distinction, evidence,
  objection, extension, reply, synthesis, response. `response` means no kind
  was chosen, which is the default.
- `nonce` is three random bytes, so the same words from two people, or twice
  from one, are different records.
- `extras` is a map from small numbers to values. Period: 1 title, 2 return
  URL, 3 the opening collection: IDs of earlier contributions this period
  carries forward, in ID order (successors only). Contribution: 1 source URLs, 2 the ID this corrects, 3 tags (up to four
  free labels of up to 24 characters; a group's tags are the ones its
  records use). Keys 16 and up
  are unknown to this version; they are kept untouched (up to 2 KB) so a
  record made by a later version keeps its ID when passed along.

## IDs

A record's ID is the first 12 bytes of SHA-256 over its canonical encoding
(the list above with every reference written as 12 raw bytes), shown as 16
base64url characters. Consequences:

- Records are immutable. A changed record is a different record; a
  correction is a new contribution pointing at the old one.
- Two different records cannot share an ID, and a record can only refer to
  records that existed before it, so reference cycles cannot be built.
- IDs are never stored in a link. The reader recomputes them.

## Link payload

    <kind><version>.<base64url( check || deflate( cbor([record, …]) ) )>

1. **Pack.** Records are written periods first (by generation, then ID), then
   contributions (by time, then ID). A reference to a record earlier in the
   same link is written as its position, a single byte; any other reference
   is the 12-byte ID. The same set of records always gives the same link.
2. **Compress.** Raw DEFLATE, level 9, with the preset word list in
   `dictionary.ts`. The list is frozen for version 1.
3. **Check.** The first 4 bytes of SHA-256 over the compressed bytes are put
   in front. A cut-off or altered link fails this check.
4. **Encode.** Base64url without padding. Only the canonical spelling is read.

`kind` is `H` (periods only) or `R` (includes contributions). `version` is
the codec version. A higher number gives "made by a newer version"; anything
else unreadable gives "This link is incomplete. Ask for it again or open the
file." The payload goes after `#` in a URL, which browsers do not send to
the web server.

## Limits on input

| Limit | Value |
|---|---:|
| Payload length | 64,000 characters |
| Size after decompression | 512 KB, checked every 1 KB of input |
| Records in one link | 500 |
| Essay | 360 words, 24 paragraphs |
| Contribution | 360 words whatever its kind, and 40 characters per allowed word |
| Names | 60 characters |
| Targets per contribution | 12 |
| Parents per period | 8 |
| URLs | https only, no embedded login, 500 characters |

Text must be NFC-normalized with no control characters. It is stored as
plain text and must be escaped wherever it is shown.

## Combining

A document is a set of records keyed by ID. Combining is set union, returned
in ID order. So A+B = B+A, (A+B)+C = A+(B+C) and A+A = A, and no input is the
master copy. `combine` refuses, changing nothing, if the inputs contain
periods from different conversations. It never drops a record: `inspect`
lists whatever is referred to but absent, and whatever does not add up
(a generation that is not one more than its highest parent, a day that
disagrees with the time, a paragraph that does not exist, a target in
another conversation).

Generations: the first period is 1. A successor is one more than the highest
generation among its parents. Combining for reading creates no period, so
it never advances the number.

## Word count

Text is normalized to NFC and split with the Unicode word segmenter
(`Intl.Segmenter`, word granularity). Segments marked word-like are counted.
"don't" is one word, "well-formed" is two, punctuation and emoji are none.
