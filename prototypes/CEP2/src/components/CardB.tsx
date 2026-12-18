import { VERDICT_LABEL, type PackQuestion } from '../data/packs'
import ScrollArea from './ScrollArea'

type Props = { questions: PackQuestion[]; tip: string }

export default function CardB({ questions, tip }: Props) {
  return (
    <section className="card" aria-label="Card B: per-topic feedback with evidence">
      <div className="card-head">
        <span className="card-tag">Card B</span>
        <h2 className="card-title">Where you stand, topic by topic</h2>
      </div>
      <ScrollArea>
        <div className="topic-list">
          {questions.map((question) => (
            <article className="topic" key={question.id}>
              <div className="topic-head">
                <span className="topic-name">{question.topic}</span>
                <span className={`verdict ${question.verdict}`}>
                  {VERDICT_LABEL[question.verdict]}
                </span>
              </div>
              <blockquote className="evidence">
                <span className="evidence-label">You said</span>
                {question.evidence}
              </blockquote>
            </article>
          ))}
        </div>

        <div className="tip">
          <span className="tip-label">One thing to do next</span>
          <p>{tip}</p>
        </div>
      </ScrollArea>
    </section>
  )
}
