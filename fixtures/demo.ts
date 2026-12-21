// DEMONSTRATION MATERIAL. The essay and replies below were written as sample
// text for testing. The contributors are fictional. None of it is anyone's
// actual position.
import { createContribution, createPeriod, toSet, type Contribution, type Period } from '../src/engine/index.ts'

export const QUESTION = 'Can intellectual assessment be separated from a particular tradition of intellectual influence?'

export const ESSAY = `When we call an essay rigorous or a proof elegant, we speak as if the judgment stood on its own. Yet every standard we use was taught to us by someone, who learned it from someone else. The question is whether that inheritance is merely how we came to hold the standard, or part of what the standard is.

One answer says origin and validity are separate matters. A rule of inference discovered in one city works in every other. To dismiss a standard because of where it arose is a familiar mistake, and to accept one for the same reason is no better. On this view, tradition is a ladder we may kick away.

But many standards are not like rules of inference. What counts as a telling example, a fair summary, or a question worth asking is learned by apprenticeship. We absorb it from particular teachers and particular books. Remove that lineage and the standard does not become neutral. It becomes hard to state at all.

Consider how a reader is trained to notice a weak argument. She is shown cases, corrected, and shown more cases. The skill she gains cannot be fully written down, and those who share it recognize one another's judgments quickly. Outsiders may find the same judgments arbitrary, although they are nothing of the kind.

If this is right, assessment cannot be fully separated from a tradition of influence. Any examiner brings a lineage into the room. The honest course is to name that lineage and let the person assessed answer from their own. A claim that seems weak by one inheritance may be well formed within another.

None of this makes every standard equally good. Traditions can be compared by what they allow us to see, and by whether they can explain their rivals' successes. It does mean that fairness starts with knowing whose standards are being applied, and saying so before the marking begins.`

export const DISTINCTION = `I would separate two things this paragraph runs together: how a standard is learned and how it is justified. Apprenticeship explains the first. It does not settle the second. A surgeon learns sterile technique from particular teachers, yet the reason it is correct has to do with infection, which anyone can check. Some standards in the humanities may be like this, with reasons that can be stated once the skill is in place. Others may have no justification beyond the practice itself. The essay needs to say which kind it means, because only the second kind supports its conclusion.`

export const OBJECTION = `This proves too much. If a claim only has to be well formed within its own inheritance, then no examiner can ever say it is wrong, only that it is foreign. Yet we do think some inherited standards were mistakes, and that the people who held them could have known better. Naming a lineage is good manners. It is not an argument. The paragraph needs some test that a tradition can fail by its own lights or by evidence available to everyone. Without one, assessment turns into a description of who taught whom.`

export const REPLY = `Taken together, these two responses point to the same gap. Ines asks whether a standard has reasons that can be stated apart from the practice. Tobias asks for a test that a tradition could fail. I think one answer serves both. A tradition earns authority when it can state, in terms a rival would accept, what would count against its own judgments. Sterile technique passes easily. A taste for a certain prose style may not pass at all, and should then be offered as a preference. This keeps the essay's point about honesty while giving up the stronger claim in paragraph five. An examiner should name their lineage and also say which of their standards they could defend to an outsider. The person assessed can then answer on either ground. What remains open is who decides whether a rival's terms have been met.`

const at = (iso: string) => Date.parse(iso) / 1000

export interface Demo {
  period: Period
  distinction: Contribution
  objection: Contribution
  reply: Contribution
}

export function buildDemo(): Demo {
  const period = createPeriod({
    question: QUESTION, essay: ESSAY, convenor: 'Demonstration',
    start: '2026-12-21', zone: 'Asia/Tokyo', title: 'Where standards come from',
  })
  const distinction = createContribution({
    period, author: 'Ines Varga', form: 'distinction', text: DISTINCTION, nonce: '0a0b0c',
    targets: [{ type: 'paragraph', period: period.id, index: 2 }], now: at('2026-12-22T09:15:00+09:00'),
  })
  const objection = createContribution({
    period, author: 'Tobias Lindqvist', form: 'objection', text: OBJECTION, nonce: '1a1b1c',
    targets: [{ type: 'paragraph', period: period.id, index: 4 }], now: at('2026-12-23T20:40:00+09:00'),
  })
  const reply = createContribution({
    period, author: 'Amara Dey', form: 'reply', text: REPLY, nonce: '2a2b2c',
    targets: [{ type: 'contribution', id: distinction.id }, { type: 'contribution', id: objection.id }],
    now: at('2026-12-24T07:05:00+09:00'),
  })
  return { period, distinction, objection, reply }
}

export { toSet }
