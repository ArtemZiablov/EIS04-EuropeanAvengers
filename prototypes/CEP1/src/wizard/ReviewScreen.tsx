import type { Field } from '../data/bank'
import { exportJson } from '../lib/export'
import { VERDICT_LABEL, sessionResults } from '../lib/results'
import { MODE_LABEL, summarize, type SessionRecord } from '../lib/session'
import { answerLabel, questionsFor } from '../questionnaire'

type Props = {
  session: SessionRecord
  field: Field
  onDone: () => void
}

export default function ReviewScreen({ session, field, onDone }: Props) {
  const summary = summarize(session)
  const results = sessionResults(field.sets[session.setIndex], session)
  const notes = session.events.filter((e) => e.type === 'note')
  const tiles: [string, string | number][] = [
    ['Length', summary.duration_s === null ? '—' : `${Math.floor(summary.duration_s / 60)}:${String(summary.duration_s % 60).padStart(2, '0')}`],
    ['Main questions', summary.main_questions],
    ['Follow-ups', summary.follow_ups],
    ['Gaps (weak + blank)', summary.gaps],
    ['Probed after blank', summary.probed_after_blank],
    ['Unrated', summary.unrated],
  ]

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          {session.participant} · Session {session.mode}
        </div>
        <span className="chip">{MODE_LABEL[session.mode]}</span>
        <span className="chip">
          {field.name} · set {session.setIndex + 1}
        </span>
      </header>

      <main className="setup">
        <div className="setup-intro">
          <h1 className="setup-title">Session finished</h1>
          <p className="setup-lead">
            {session.questionnaire
              ? 'The participant has sent the form.'
              : 'Waiting for the participant to fill in the form on the student screen…'}
          </p>
        </div>

        <div className="tiles">
          {tiles.map(([label, value]) => (
            <div key={label} className="tile">
              <span className="tile-value">{value}</span>
              <span className="tile-label">{label}</span>
            </div>
          ))}
        </div>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-label">
              {session.questionnaire ? 'Shown to the participant' : 'Results the participant will see'}
            </span>
            {results.scorePct !== null && (
              <span className="next-reason">
                {results.scorePct}% · {results.message}
              </span>
            )}
          </div>
          <dl className="answers">
            {results.items.map((item) => (
              <div key={item.topicId}>
                <dt>{item.title}</dt>
                <dd>
                  <span className={`verdict verdict-${item.verdict}`}>{VERDICT_LABEL[item.verdict]}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {session.questionnaire && (
          <section className="panel">
            <div className="panel-head">
              <span className="panel-label">Questionnaire</span>
            </div>
            <dl className="answers">
              {questionsFor(session.sessionNumber).map((question) => (
                <div key={question.id}>
                  <dt>{question.prompt}</dt>
                  <dd>{answerLabel(question, session.questionnaire![question.id])}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {notes.length > 0 && (
          <section className="panel">
            <div className="panel-head">
              <span className="panel-label">Your notes</span>
            </div>
            <ul className="notes">
              {notes.map((n, i) => (
                <li key={i}>{n.type === 'note' && n.text}</li>
              ))}
            </ul>
          </section>
        )}

        <div className="setup-footer">
          <button type="button" className="primary-btn" onClick={onDone}>
            Back to setup
          </button>
          <button
            type="button"
            className="ghost-btn"
            onClick={() => exportJson([session], `cep1-${session.participant}-${session.mode}`)}
          >
            Download this session
          </button>
          {!session.questionnaire && (
            <span className="setup-hint">Going back now is fine — the form answer still gets saved.</span>
          )}
        </div>
      </main>
    </div>
  )
}
