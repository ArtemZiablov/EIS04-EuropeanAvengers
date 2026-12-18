export type Verdict = 'solid' | 'shaky' | 'not-yet'

export type PackQuestion = {
  id: string
  topic: string
  prompt: string
  /** Written in advance — the examiner says this regardless of what was answered. */
  verdict: Verdict
  evidence: string
}

export type Pack = {
  id: string
  field: string
  subject: string
  blurb: string
  questions: PackQuestion[]
  tip: string
  grade: string
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  solid: 'Solid',
  shaky: 'Shaky',
  'not-yet': 'Not yet',
}

export const GRADES = ['A', 'B', 'C', 'D', 'E', 'F']

export const PACKS: Pack[] = [
  {
    id: 'software',
    field: 'Software engineering',
    subject: 'Software engineering',
    blurb: 'Branching, tests, technical debt, concurrent writes.',
    questions: [
      {
        id: 'sw-1',
        topic: 'Branching',
        prompt:
          'Why do we work on branches at all? What goes wrong if everyone commits straight to main?',
        verdict: 'solid',
        evidence:
          "You branch so unfinished work doesn't break what everyone else is using. The downside is that if you leave a branch too long it drifts, and merging it back becomes its own job.",
      },
      {
        id: 'sw-2',
        topic: 'Kinds of tests',
        prompt: 'What is the difference between a unit test and an integration test, and why keep both?',
        verdict: 'solid',
        evidence:
          'A unit test checks one piece on its own, so when it fails you know exactly where to look. An integration test is slower, but it catches the things that only break once the parts are wired together.',
      },
      {
        id: 'sw-3',
        topic: 'Shipping imperfect code',
        prompt: 'When is it right to ship code you know is badly written?',
        verdict: 'shaky',
        evidence:
          'Sometimes you just have to ship it because of the deadline, and then you fix it later when there is time.',
      },
      {
        id: 'sw-4',
        topic: 'Two writers, one record',
        prompt:
          'Two users press save at the same time on the same record. Walk me through what can go wrong, and how you would stop it.',
        verdict: 'not-yet',
        evidence:
          'They would both save and… I think one of them overwrites the other? You would need some kind of lock, but I am not sure how you would actually do it.',
      },
    ],
    tip: 'Both of your strong answers ended by naming what the approach costs you — branches drift, integration tests are slow. The weaker two stopped at the first half. Redo question 3 in that same shape: say what shipping it buys you, then say how the debt gets paid back. If you cannot name the second half, you have an instinct rather than a decision.',
    grade: 'C',
  },
  {
    id: 'robotics',
    field: 'Robotics',
    subject: 'Robotics',
    blurb: 'Sensing, feedback loops, odometry drift, safety priorities.',
    questions: [
      {
        id: 'rb-1',
        topic: 'Why more than one sensor',
        prompt:
          'Why does a robot need more than one kind of sensor? Give an example where one sensor on its own would fail.',
        verdict: 'solid',
        evidence:
          'Because each one fails in a different way. A camera is useless in the dark and GPS does not work indoors, so you use something else to cover the gap.',
      },
      {
        id: 'rb-2',
        topic: 'Feedback loops',
        prompt: 'What does a feedback loop do in a robot, and what happens without one?',
        verdict: 'solid',
        evidence:
          'It measures what actually happened and corrects towards where you wanted to be. Without it you are just assuming the world behaved the way your model said it would.',
      },
      {
        id: 'rb-3',
        topic: 'Odometry drift',
        prompt:
          'The wheel odometry says the robot has travelled ten metres, but it has actually travelled nine. How does that error behave over the next hour, and what do you do about it?',
        verdict: 'shaky',
        evidence:
          'The error would keep building up as it keeps driving, so after a while the position is wrong. You would recalibrate it.',
      },
      {
        id: 'rb-4',
        topic: 'Safe or finished',
        prompt:
          'Your robot has to choose between stopping safely and completing its task. How do you encode that priority, and who is responsible when it gets it wrong?',
        verdict: 'not-yet',
        evidence:
          'Safety should always come first, obviously. Who is responsible… the company, I guess? I had not really thought about it.',
      },
    ],
    tip: 'You were strongest when you named a failure mode concretely — a camera in the dark, a model that assumed too much. Question 3 stopped one step short: you spotted that the error accumulates, but not what you would correct it against. Name the external reference and that answer is complete.',
    grade: 'C',
  },
  {
    id: 'marketing',
    field: 'Marketing',
    subject: 'Marketing',
    blurb: 'Segments, brand vs. performance, attribution, metrics that lie.',
    questions: [
      {
        id: 'mk-1',
        topic: 'Segments',
        prompt: 'What is a target segment, and why not simply market to everyone?',
        verdict: 'solid',
        evidence:
          'Because your budget is finite, and a message that tries to speak to everybody ends up speaking to nobody in particular.',
      },
      {
        id: 'mk-2',
        topic: 'Brand vs. performance',
        prompt:
          'What is the difference between a campaign that builds a brand and one that drives a sale this week? Why would a company fund both?',
        verdict: 'solid',
        evidence:
          'Performance is this week’s sales and you can measure it directly. Brand is slower and much harder to attribute, which is not the same thing as it not working.',
      },
      {
        id: 'mk-3',
        topic: 'Who gets the credit',
        prompt:
          'A customer sees your ad, searches for your brand by name, then buys. Which channel gets the credit — and why does the answer matter?',
        verdict: 'shaky',
        evidence:
          'Search gets the credit, because that is the last thing they clicked. That is how the tools report it anyway.',
      },
      {
        id: 'mk-4',
        topic: "The metric moved, the money didn't",
        prompt:
          'Your campaign doubled click-through but sales did not move. What are the possible explanations, and how would you tell them apart?',
        verdict: 'not-yet',
        evidence:
          'Maybe the ad was bad? Or people clicked and then did not buy. I would probably look at the data and see.',
      },
    ],
    tip: 'Your first two answers each held two things at once — the cost and the benefit, the measurable and the unmeasurable. Question 3 reported what the tool says instead of asking whether the tool is right, and question 4 named one cause where there are several. Force yourself to a second explanation, then say how you would tell the two apart.',
    grade: 'C',
  },
  {
    id: 'business',
    field: 'International business',
    subject: 'International business',
    blurb: 'Expansion, entry modes, currency exposure, adapt vs. standardise.',
    questions: [
      {
        id: 'ib-1',
        topic: 'Why go abroad',
        prompt:
          'Why would an already profitable company expand into another country rather than grow at home?',
        verdict: 'solid',
        evidence:
          'Usually the home market is saturated, so growth has to come from somewhere else. But it is not free — you are taking on costs and risks you did not have before.',
      },
      {
        id: 'ib-2',
        topic: 'How to enter',
        prompt:
          'What are the trade-offs between exporting, licensing to a local partner, and setting up your own subsidiary?',
        verdict: 'solid',
        evidence:
          'Exporting is cheap and low commitment, but you do not control much. A subsidiary gives you full control and you are fully exposed if it goes wrong. Licensing sits somewhere in between.',
      },
      {
        id: 'ib-3',
        topic: 'Costs here, revenue there',
        prompt:
          'Your costs are in euros and your revenue is in dollars. What risk does that create, and how would you manage it?',
        verdict: 'shaky',
        evidence: 'If the dollar weakens you earn less, so you lose money. You would hedge it.',
      },
      {
        id: 'ib-4',
        topic: 'Standardise or adapt',
        prompt:
          'When should a company adapt its product for a local market, and when does adapting destroy the point of the brand?',
        verdict: 'not-yet',
        evidence:
          'It depends on the market, really. Some things you have to change and some things you do not.',
      },
    ],
    tip: 'Your entry-mode answer was the strongest thing you said, because you put the three options on one scale instead of listing them. Questions 3 and 4 never got to a scale. For adaptation, draw the line somewhere specific — what the brand promises versus how it is delivered — and then defend where you put it.',
    grade: 'C',
  },
  {
    id: 'law',
    field: 'International law',
    subject: 'International law',
    blurb: 'Sources, treaty vs. custom, enforcement, cross-border jurisdiction.',
    questions: [
      {
        id: 'il-1',
        topic: 'Where it comes from',
        prompt: 'Where does international law actually come from, if there is no world parliament?',
        verdict: 'solid',
        evidence:
          'There is no legislature, so it comes from treaties that states sign and from custom — what states actually do and accept as binding. Consent is doing most of the work.',
      },
      {
        id: 'il-2',
        topic: 'Treaty or custom',
        prompt:
          'What is the difference between an obligation under a treaty and one under customary international law?',
        verdict: 'solid',
        evidence:
          'A treaty binds the states that signed it. Custom can bind states generally, through consistent practice plus the belief that they are obliged to do it.',
      },
      {
        id: 'il-3',
        topic: 'When a state refuses',
        prompt:
          'A state breaks international law and refuses to comply. What actually happens — and is it still law if nobody can force it?',
        verdict: 'shaky',
        evidence:
          'Not much really happens, there is no police force. That is why people say international law is not real law.',
      },
      {
        id: 'il-4',
        topic: 'Harm across a border',
        prompt:
          'A company headquartered in one country causes harm in another through a local subsidiary. Which court can hear the case, and on what basis?',
        verdict: 'not-yet',
        evidence:
          'You would sue in the country where the harm happened, I think. The subsidiary thing makes it complicated, but I do not know how that gets resolved.',
      },
    ],
    tip: 'You were precise where it counts — consent, and practice plus obligation. Question 3 took a position without doing the work: you asserted there are no consequences without testing that against countermeasures, reputation or treaty suspension. Either position can be right; the argument is the thing being marked.',
    grade: 'C',
  },
]

export function packById(id: string | null): Pack | undefined {
  return PACKS.find((pack) => pack.id === id)
}
