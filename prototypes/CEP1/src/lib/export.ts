import { fieldById } from '../data/bank'
import { sessionResults } from './results'
import { summarize, type SessionRecord } from './session'

type Row = Record<string, string | number | boolean | null | undefined>

function toCsv(rows: Row[]): string {
  const columns: string[] = []
  for (const row of rows) {
    for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key)
  }
  const cell = (value: Row[string]) => {
    if (value === null || value === undefined) return ''
    const text = String(value)
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return [columns.join(','), ...rows.map((row) => columns.map((c) => cell(row[c])).join(','))].join('\n')
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function stamp() {
  return new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
}

function base(session: SessionRecord): Row {
  return {
    session_id: session.id,
    participant: session.participant,
    session_number: session.sessionNumber,
    mode: session.mode,
    field: fieldById(session.fieldId)?.name ?? session.fieldId,
  }
}

export function exportJson(sessions: SessionRecord[], name = 'cep1-sessions') {
  download(`${name}-${stamp()}.json`, JSON.stringify(sessions, null, 2), 'application/json')
}

/** One row per session: the setup, the counts from the log and the questionnaire. */
export function exportSummaryCsv(sessions: SessionRecord[]) {
  const rows = sessions.map((session) => ({
    ...base(session),
    question_set: session.setIndex + 1,
    first_timer: session.firstTimer,
    blank_policy: session.blankPolicy,
    started_at: new Date(session.startedAt).toISOString(),
    ...summarize(session),
    ...resultColumns(session),
    ...Object.fromEntries(
      Object.entries(session.questionnaire ?? {}).map(([key, value]) => [`q_${key}`, value]),
    ),
  }))
  download(`cep1-summary-${stamp()}.csv`, toCsv(rows), 'text/csv')
}

/** What the participant was shown at the end of the session. */
function resultColumns(session: SessionRecord): Row {
  const field = fieldById(session.fieldId)
  if (!field) return {}
  const { counts, scorePct } = sessionResults(field.sets[session.setIndex], session)
  return { solid: counts.solid, shaky: counts.shaky, not_yet: counts['not-yet'], score_pct: scorePct }
}

/** One row per logged event, for timing analysis. */
export function exportEventsCsv(sessions: SessionRecord[]) {
  const rows = sessions.flatMap((session) =>
    session.events.map((event) => ({
      ...base(session),
      t_s: (event.t / 1000).toFixed(1),
      type: event.type,
      kind: event.type === 'say' ? event.kind : '',
      topic: 'topicId' in event ? event.topicId : '',
      follow_up:
        'followUp' in event && event.followUp !== null && event.followUp !== undefined
          ? event.followUp + 1
          : '',
      rating: event.type === 'rate' ? event.rating : '',
      line_id: 'lineId' in event ? event.lineId : '',
      text: event.type === 'say' || event.type === 'note' ? event.text : '',
    })),
  )
  download(`cep1-events-${stamp()}.csv`, toCsv(rows), 'text/csv')
}
