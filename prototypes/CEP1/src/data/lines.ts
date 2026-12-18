export function introLine(fieldName: string) {
  return `Hello. I am your examiner today. I will ask you some questions about ${fieldName.toLowerCase()}. Please answer out loud, in your own words. Let's begin.`
}

export const CLOSING_LINE =
  'That is the end of the exam. Thank you. Please fill in the short form on the screen. Your results will appear after it.'

/** Spoken before every main question after the first, in both sessions. */
export const NEXT_PREFIX = 'Next question. '

export const REPEAT_PREFIX = 'I will repeat the question. '

export const TEST_LINE = "This is the examiner's voice."

export type CannedLine = { key: string; text: string }

/**
 * Neutral lines only — nothing here probes the answer, so session A stays a fixed
 * list and the follow-up cap in session B cannot be bypassed.
 */
export const CANNED_LINES: CannedLine[] = [
  { key: 't', text: 'Take your time.' },
  { key: 'o', text: 'Okay.' },
  { key: 'c', text: 'Please continue.' },
  { key: 'm', text: "Let's move on." },
  { key: 'a', text: 'Please answer out loud.' },
  { key: 'l', text: 'Could you speak a little louder, please?' },
]
