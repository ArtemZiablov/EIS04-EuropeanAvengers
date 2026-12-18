import { VERDICT_LABEL, type Results, type Verdict } from '../lib/results'

type Props = {
  results: Results
  fieldName: string
}

const ORDER: Verdict[] = ['solid', 'shaky', 'not-yet']

/** The participant's own feedback, shown after the questionnaire is sent. */
export default function ResultsView({ results, fieldName }: Props) {
  const { items, counts, scorePct, message } = results

  return (
    <div className="results">
      <h1 className="student-title">Your results</h1>
      <p className="student-lead">
        {fieldName} · {items.length} {items.length === 1 ? 'topic' : 'topics'}
      </p>

      {scorePct !== null && (
        <section className="results-score">
          <div className="results-score-head">
            <span className="results-pct">{scorePct}%</span>
            <span className="results-message">{message}</span>
          </div>
          <div className="score-bar" role="img" aria-label={`Score ${scorePct} percent`}>
            <span style={{ width: `${scorePct}%` }} />
          </div>
          <div className="results-counts">
            {ORDER.map((verdict) => (
              <span key={verdict} className={`verdict verdict-${verdict}`}>
                {counts[verdict]} {VERDICT_LABEL[verdict]}
              </span>
            ))}
          </div>
        </section>
      )}

      <ol className="results-list">
        {items.map((item) => (
          <li key={item.topicId} className="results-item">
            <div className="results-item-head">
              <span className="results-topic">{item.title}</span>
              <span className={`verdict verdict-${item.verdict}`}>{VERDICT_LABEL[item.verdict]}</span>
            </div>
            <p className="results-question">{item.question}</p>
            {item.goodAnswer && (
              <p className="results-good">
                <span className="mini-label">A strong answer covers</span>
                {item.goodAnswer}
              </p>
            )}
          </li>
        ))}
      </ol>

      <p className="student-lead results-foot">You can let the facilitator know you are done.</p>
    </div>
  )
}
