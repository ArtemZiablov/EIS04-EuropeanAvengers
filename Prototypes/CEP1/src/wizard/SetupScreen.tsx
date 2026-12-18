import { useState } from 'react'
import { DIFFICULTY_LABEL, FIELDS, fieldById } from '../data/bank'
import { exportEventsCsv, exportJson, exportSummaryCsv } from '../lib/export'
import {
  MODE_LABEL,
  summarize,
  type BlankPolicy,
  type Mode,
  type SessionConfig,
  type SessionRecord,
} from '../lib/session'
import { canSpeak, useVoices } from '../lib/speech'
import StudentStatus, { type StudentLink } from './StudentStatus'

export type Prefs = {
  voiceURI: string | null
  rate: number
  showCaptions: boolean
  blankPolicy: BlankPolicy
}

type Props = {
  sessions: SessionRecord[]
  prefs: Prefs
  student: StudentLink
  onPrefs: (prefs: Prefs) => void
  onTestVoice: (voiceURI: string | null, rate: number) => void
  onStart: (config: SessionConfig) => void
  onDelete: (id: string) => void
}

/** Odd participant numbers start with A and even ones with B, so order effects cancel out. */
function firstModeFor(participant: string): Mode | null {
  const digits = participant.match(/\d+/)
  if (!digits) return null
  return Number(digits[0]) % 2 === 1 ? 'A' : 'B'
}

function formatDuration(seconds: number | null) {
  if (seconds === null) return '—'
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export default function SetupScreen({
  sessions,
  prefs,
  student,
  onPrefs,
  onTestVoice,
  onStart,
  onDelete,
}: Props) {
  const voices = useVoices()
  const [participant, setParticipant] = useState('')
  const [sessionNumber, setSessionNumber] = useState<1 | 2>(1)
  const [mode, setMode] = useState<Mode>('A')
  const [fieldId, setFieldId] = useState(FIELDS[0].id)
  const [setIndex, setSetIndex] = useState<0 | 1>(0)
  const [firstTimer, setFirstTimer] = useState(true)
  const [hint, setHint] = useState('')

  const field = fieldById(fieldId)!
  const setPref = <K extends keyof Prefs>(key: K, value: Prefs[K]) => onPrefs({ ...prefs, [key]: value })

  // A returning participant gets the other mode and the other question set.
  function changeParticipant(value: string) {
    setParticipant(value)
    const id = value.trim().toLowerCase()
    const theirs = sessions.filter((s) => s.participant.trim().toLowerCase() === id)
    const previous = theirs[theirs.length - 1]
    if (id && previous) {
      setSessionNumber(2)
      setMode(previous.mode === 'A' ? 'B' : 'A')
      setSetIndex(previous.setIndex === 0 ? 1 : 0)
      setFieldId(previous.fieldId)
      setFirstTimer(previous.firstTimer)
      setHint(`Second session: session 1 was ${previous.mode} with set ${previous.setIndex + 1}.`)
      return
    }
    setSessionNumber(1)
    setSetIndex(0)
    const first = firstModeFor(value)
    if (first) {
      setMode(first)
      setHint(`First session: ${first === 'A' ? 'odd' : 'even'} participant number, so ${first} first.`)
    } else {
      setHint('')
    }
  }

  function start() {
    onStart({
      participant: participant.trim(),
      fieldId,
      mode,
      setIndex,
      sessionNumber,
      firstTimer,
      blankPolicy: prefs.blankPolicy,
      showCaptions: prefs.showCaptions,
      voiceURI: prefs.voiceURI,
      rate: prefs.rate,
    })
  }

  const finished = sessions.filter((s) => s.endedAt)

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          AI Examiner · Wizard
        </div>
        <div className="topbar-meta">
          <StudentStatus student={student} />
        </div>
      </header>

      <main className="setup">
        <div className="setup-intro">
          <h1 className="setup-title">New session</h1>
          <p className="setup-lead">
            Put the student window on the screen the participant faces and have them press{' '}
            <em>I'm ready</em>. This window stays on yours.
          </p>
        </div>

        <section className="panel">
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Participant</span>
              <input
                className="input"
                placeholder="P01"
                value={participant}
                onChange={(event) => changeParticipant(event.target.value)}
              />
            </label>

            <div className="field">
              <span className="field-label">Session</span>
              <Segmented
                value={sessionNumber}
                options={[
                  [1, 'First'],
                  [2, 'Second'],
                ]}
                onChange={setSessionNumber}
              />
            </div>

            <div className="field">
              <span className="field-label">Mode</span>
              <Segmented
                value={mode}
                options={[
                  ['A', MODE_LABEL.A],
                  ['B', MODE_LABEL.B],
                ]}
                onChange={setMode}
              />
            </div>

            <div className="field">
              <span className="field-label">First time with a voice examiner?</span>
              <Segmented
                value={firstTimer}
                options={[
                  [true, 'Yes'],
                  [false, 'No'],
                ]}
                onChange={setFirstTimer}
              />
            </div>
          </div>
          {hint && <p className="setup-hint">{hint}</p>}
        </section>

        <section className="panel">
          <div className="field">
            <span className="field-label">Field — use the one the participant actually studied</span>
            <div className="field-grid" role="radiogroup">
              {FIELDS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={f.id === fieldId}
                  className="choice-btn"
                  onClick={() => setFieldId(f.id)}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Question set — a different one in each session</span>
            <Segmented
              value={setIndex}
              options={[
                [0, 'Set 1'],
                [1, 'Set 2'],
              ]}
              onChange={setSetIndex}
            />
            <ol className="set-preview">
              {field.sets[setIndex].map((topic) => (
                <li key={topic.id}>
                  {topic.title} <span className={`diff diff-${topic.difficulty}`}>{DIFFICULTY_LABEL[topic.difficulty]}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="panel">
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Voice</span>
              <select
                className="input"
                value={prefs.voiceURI ?? ''}
                onChange={(event) => setPref('voiceURI', event.target.value || null)}
                disabled={!canSpeak}
              >
                <option value="">Browser default</option>
                {voices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Speed · {prefs.rate.toFixed(2)}×</span>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={prefs.rate}
                onChange={(event) => setPref('rate', Number(event.target.value))}
              />
            </label>

            <div className="field">
              <span className="field-label">&nbsp;</span>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => onTestVoice(prefs.voiceURI, prefs.rate)}
                disabled={!student.ready}
                title={student.ready ? undefined : 'The student window has to be open and clicked first.'}
              >
                Test on student window
              </button>
            </div>

            <div className="field">
              <span className="field-label">Question text on student screen</span>
              <Segmented
                value={prefs.showCaptions}
                options={[
                  [false, 'Voice only'],
                  [true, 'Show text'],
                ]}
                onChange={(value) => setPref('showCaptions', value)}
              />
            </div>

            <div className="field field-wide">
              <span className="field-label">Session B · after a blank answer</span>
              <Segmented
                value={prefs.blankPolicy}
                options={[
                  ['probe', 'Probe like a weak answer (as in the brief)'],
                  ['easier', 'Skip to an easier question'],
                ]}
                onChange={(value) => setPref('blankPolicy', value)}
              />
            </div>
          </div>
        </section>

        <div className="setup-footer">
          <button type="button" className="primary-btn" onClick={start} disabled={!participant.trim()}>
            Start session {mode}
          </button>
          {!participant.trim() && <span className="setup-hint">Enter a participant ID to start.</span>}
          {participant.trim() && !student.ready && (
            <span className="setup-hint">The student window is not ready yet — nothing will be heard.</span>
          )}
        </div>

        {sessions.length > 0 && (
          <section className="history">
            <div className="history-head">
              <h2 className="history-title">Sessions</h2>
              <div className="history-actions">
                <button type="button" className="ghost-btn" onClick={() => exportSummaryCsv(finished)}>
                  Summary CSV
                </button>
                <button type="button" className="ghost-btn" onClick={() => exportEventsCsv(finished)}>
                  Events CSV
                </button>
                <button type="button" className="ghost-btn" onClick={() => exportJson(sessions)}>
                  All as JSON
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Participant</th>
                    <th>Session</th>
                    <th>Mode</th>
                    <th>Field</th>
                    <th>Length</th>
                    <th>Asked</th>
                    <th>Gaps</th>
                    <th>Form</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...sessions].reverse().map((session) => {
                    const summary = summarize(session)
                    return (
                      <tr key={session.id}>
                        <td>{session.participant}</td>
                        <td>
                          {session.sessionNumber} · set {session.setIndex + 1}
                        </td>
                        <td>{session.mode}</td>
                        <td>{fieldById(session.fieldId)?.name}</td>
                        <td>{session.endedAt ? formatDuration(summary.duration_s) : 'Unfinished'}</td>
                        <td>
                          {summary.main_questions} + {summary.follow_ups}
                        </td>
                        <td>{summary.gaps}</td>
                        <td>{session.questionnaire ? '✓' : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => {
                              if (window.confirm(`Delete session ${session.mode} of ${session.participant}?`)) {
                                onDelete(session.id)
                              }
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

type SegmentedProps<T> = {
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}

function Segmented<T extends string | number | boolean>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group">
      {options.map(([option, label]) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
