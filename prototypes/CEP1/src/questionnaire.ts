export type Answers = Record<string, string | number>

type Option = { value: string; label: string }

export type FormQuestion =
  | { id: string; kind: 'scale'; prompt: string; low: string; high: string }
  | { id: string; kind: 'choice'; prompt: string; options: Option[] }
  | { id: string; kind: 'text'; prompt: string }

const FIRST_SECOND_SAME: Option[] = [
  { value: 'first', label: 'The first session' },
  { value: 'second', label: 'This session' },
  { value: 'same', label: 'No difference' },
]

/** Asked after every session. Each one maps to an expected result of CEP 1. */
export const SESSION_QUESTIONS: FormQuestion[] = [
  {
    id: 'pressure_start',
    kind: 'scale',
    prompt: 'How much pressure did you feel at the start of the session?',
    low: 'None',
    high: 'A lot',
  },
  {
    id: 'pressure_end',
    kind: 'scale',
    prompt: 'How much pressure did you feel towards the end?',
    low: 'None',
    high: 'A lot',
  },
  {
    id: 'vs_human',
    kind: 'choice',
    prompt: 'Compared with a human examiner, the pressure was…',
    options: [
      { value: 'less', label: 'Less' },
      { value: 'same', label: 'About the same' },
      { value: 'more', label: 'More' },
    ],
  },
  {
    id: 'realism',
    kind: 'scale',
    prompt: 'How much did this feel like a real oral exam?',
    low: 'Not at all',
    high: 'Exactly like one',
  },
  {
    id: 'gaps',
    kind: 'scale',
    prompt: 'How well did the questions show you what you do not know yet?',
    low: 'Not at all',
    high: 'Very well',
  },
  {
    id: 'pushed',
    kind: 'choice',
    prompt: 'Did the examiner keep asking about something you could not answer?',
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes_fine', label: 'Yes, and that was fine' },
      { value: 'yes_frustrating', label: 'Yes, and it was frustrating' },
    ],
  },
  { id: 'comment', kind: 'text', prompt: 'Anything else you want to tell us? (optional)' },
]

/** Only after the second session, when there is something to compare against. */
export const COMPARISON_QUESTIONS: FormQuestion[] = [
  {
    id: 'more_real',
    kind: 'choice',
    prompt: 'Which session felt more like a real exam?',
    options: FIRST_SECOND_SAME,
  },
  {
    id: 'more_gaps',
    kind: 'choice',
    prompt: 'Which session showed you more of what you do not know?',
    options: FIRST_SECOND_SAME,
  },
]

export function questionsFor(sessionNumber: 1 | 2): FormQuestion[] {
  return sessionNumber === 2 ? [...SESSION_QUESTIONS, ...COMPARISON_QUESTIONS] : SESSION_QUESTIONS
}

export function answerLabel(question: FormQuestion, value: string | number | undefined): string {
  if (value === undefined || value === '') return '—'
  if (question.kind === 'choice') {
    return question.options.find((option) => option.value === value)?.label ?? String(value)
  }
  if (question.kind === 'scale') return `${value} / 5`
  return String(value)
}
