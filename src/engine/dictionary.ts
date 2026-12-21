// The built-in word list for codec version 1.
//
// Compression can point back into this text, so common words cost a link
// almost nothing. It is FROZEN: changing one character would make every
// existing "H1." and "R1." link unreadable. A better list means a new codec
// version with its own tag. The most common words are placed last, because
// nearer text is cheaper to point at.
const WORDS = `
apprenticeship genealogy correspondence hermeneutic epistemic normative canonical
methodology interpretation interpretations philosophical philosophy historical historically
intellectual assessment assessed examiner examiners evaluation evaluative criterion criteria
tradition traditions inheritance inherited lineage influence influences authority legitimate
validity valid invalid objective subjective neutral neutrality arbitrary universal particular
justification justified justify explanation explains explained understanding interpretation
distinction distinguish separate separated separates objection objections extension synthesis
annotation evidence example examples counterexample instance instances source sources
paragraph paragraphs sentence passage essay essays author authors reader readers writer
argument arguments premise premises conclusion conclusions inference assumption assumptions
claim claims claimed proposition thesis position positions response responses reply replies
question questions answer answers answered problem problems difficulty solution
standard standards judgment judgments judgement rule rules principle principles norm norms
practice practices skill skills knowledge learning learned teaching taught teacher teachers
student students scholar scholars scholarship discipline disciplines humanities science
history culture cultural language meaning meanings concept concepts definition term terms
reason reasons reasoning rational logic logical truth true false mistake mistaken error
theory theories account accounts view views perspective context contexts condition conditions
origin origins original source development tradition community communities society social
moral ethical political value values valuable quality worth good better best bad worse
experience evidence observation fact facts case cases matter matters issue issues
character nature form forms kind kinds sort type types sense senses respect respects
relation relations relationship difference differences different similar same common
general specific special certain possible impossible necessary sufficient likely unlikely
important significant central main further another either neither whether although though
however therefore because since unless until while where when what which who whom whose why how
suggest suggests suggested propose proposed consider considered consideration suppose assume
agree disagree accept accepted reject rejected deny denied defend defended support supports
challenge challenges qualifies qualify extends exemplifies depends depend require requires
remain remains become becomes seem seems appear appears follow follows hold holds held
think thought believe believed know known knows understand understood mean means meant
make makes made take takes taken give gives given show shows shown find finds found
call called say says said tell told ask asks asked read reading write writing written
would could should might must cannot can't doesn't don't isn't aren't wasn't didn't won't
I think that I would I agree I do not think it seems to me that it is not clear that
on the other hand in other words for example for instance in this case in that case
the point is that the question is whether the claim that the idea that the fact that
it does not it is not there is no this is not that is not we do not we cannot does not
rather than more than less than as well as such as so that in order to at least at all
according to in terms of in the sense that on this view if this is right by its own
people person someone anyone everyone nothing something anything everything
first second third last next one two three many much most more less few several some any
each every both all other others another such only also even still just already always never
often sometimes perhaps maybe quite rather very too enough almost here there now then
between among within without against through about above below after before during under over
into onto from with what your their them they these those this that there were been being
have has had having does did done will was are and for not but you all can her his our
its it's who how may way own out use new see two get him she we my me do no if or as at by on
to in of is it a an the The This That It If We In A But What And There One They
. The , the . This , and . It , but . In ; the : the ? The ' s n't of the in the to the
it is that is this is there is to be it is not of a in a is a is the and the on the for the
`

export const DICTIONARY_V1: Uint8Array = new TextEncoder().encode(WORDS.replace(/\s+/g, ' ').trim() + ' ')
