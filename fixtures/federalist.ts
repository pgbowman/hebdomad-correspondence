// The example on the home page: a real exchange from the ratification debate of 1787.
// The essay is cut from "Brutus" No. 1 (18 October 1787). The replies are cut from
// The Federalist No. 10, by James Madison writing as "Publius" (22 November 1787).
// Every passage is a continuous, word-for-word run from the texts in fixtures/sources
// (test/engine.test.ts checks this). Only the arrangement, the tags and the note are ours.
// The two writers answered each other in newspapers. They never used this tool.

export const FED_QUESTION = 'Can a free republic work over a country as large as the United States?'
export const FED_TITLE = 'Brutus No. 1 and The Federalist No. 10 (1787)'
export const FED_CONVENOR = 'Brutus'
export const FED_REPLIER = 'Publius (James Madison)'

export const FED_ESSAY: string[] = [
  "If respect is to be paid to the opinion of the greatest and wisest men who have ever thought or wrote on the science of government, we shall be constrained to conclude, that a free republic cannot succeed over a country of such immense extent, containing such a number of inhabitants, and these encreasing in such rapid progression as that of the whole United States.",
  "In a free republic, although all laws are derived from the consent of the people, yet the people do not declare their consent by themselves in person, but by representatives, chosen by them, who are supposed to know the minds of their constituents, and to be possessed of integrity to declare this mind.",
  "The territory of the United States is of vast extent; it now contains near three millions of souls, and is capable of containing much more than ten times that number. Is it practicable for a country, so large and so numerous as they will soon become, to elect a representation, that will speak their sentiments, without their becoming so numerous as to be incapable of transacting public business? It certainly is not.",
  "In a republic, the manners, sentiments, and interests of the people should be similar. If this be not the case, there will be a constant clashing of opinions; and the representatives of one part will be continually striving against those of the other. This will retard the operations of government, and prevent such conclusions as will promote the public good.",
  "In so extensive a republic, the great officers of government would soon become above the controul of the people, and abuse their power to the purpose of aggrandizing themselves, and oppressing them.",
  "These are some of the reasons by which it appears, that a free republic cannot long subsist over a country of the great extent of these states.",
]

/** paragraph: which paragraph of the essay it answers (null = the whole piece). day: 1 to 7. */
export const FED_REPLIES: { paragraph: number | null; day: number; kind?: 'distinction'; tags: string[]; text: string }[] = [
  { paragraph: 0, day: 1, kind: 'distinction', tags: ["democracy or republic"], text: "The two great points of difference between a democracy and a republic are: first, the delegation of the government, in the latter, to a small number of citizens elected by the rest; secondly, the greater number of citizens, and greater sphere of country, over which the latter may be extended." },
  { paragraph: 1, day: 1, tags: ["representation"], text: "The effect of the first difference is, on the one hand, to refine and enlarge the public views, by passing them through the medium of a chosen body of citizens, whose wisdom may best discern the true interest of their country, and whose patriotism and love of justice will be least likely to sacrifice it to temporary or partial considerations." },
  { paragraph: 2, day: 2, tags: ["representation"], text: "In the first place, it is to be remarked that, however small the republic may be, the representatives must be raised to a certain number, in order to guard against the cabals of a few; and that, however large it may be, they must be limited to a certain number, in order to guard against the confusion of a multitude. Hence, the number of representatives in the two cases not being in proportion to that of the two constituents, and being proportionally greater in the small republic, it follows that, if the proportion of fit characters be not less in the large than in the small republic, the former will present a greater option, and consequently a greater probability of a fit choice." },
  { paragraph: 3, day: 2, tags: ["extent"], text: "The smaller the society, the fewer probably will be the distinct parties and interests composing it; the fewer the distinct parties and interests, the more frequently will a majority be found of the same party; and the smaller the number of individuals composing a majority, and the smaller the compass within which they are placed, the more easily will they concert and execute their plans of oppression. Extend the sphere, and you take in a greater variety of parties and interests; you make it less probable that a majority of the whole will have a common motive to invade the rights of other citizens; or if such a common motive exists, it will be more difficult for all who feel it to discover their own strength, and to act in unison with each other." },
  { paragraph: 4, day: 3, tags: ["extent"], text: "The influence of factious leaders may kindle a flame within their particular States, but will be unable to spread a general conflagration through the other States." },
  { paragraph: null, day: 3, tags: ["extent"], text: "In the extent and proper structure of the Union, therefore, we behold a republican remedy for the diseases most incident to republican government." },
]

export const FED_NOTE =
  'About this example. Every word of the essay is from “Brutus” No. 1, printed in the New-York Journal on 18 October 1787. ' +
  'Every reply signed Publius is from The Federalist No. 10, which James Madison published five weeks later. ' +
  'The passages are word for word. We chose them, placed each reply beside the paragraph it answers, and added the tags. ' +
  'The two writers argued in newspapers. They never saw this page.'
