import { useState } from 'react'
import type { Answers, FormQuestion } from '../questionnaire'

type Props = {
  questions: FormQuestion[]
  onSubmit: (answers: Answers) => void
}

export default function QuestionnaireForm({ questions, onSubmit }: Props) {
  const [answers, setAnswers] = useState<Answers>({})
  const set = (id: string, value: string | number) => setAnswers((prev) => ({ ...prev, [id]: value }))
  const complete = questions.every((q) => q.kind === 'text' || answers[q.id] !== undefined)

  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault()
        if (complete) onSubmit(answers)
      }}
    >
      <h1 className="student-title">A few quick questions</h1>
      <p className="student-lead">About the session you just finished. There are no right answers.</p>

      {questions.map((question, index) => (
        <fieldset key={question.id} className="form-q">
          <legend>
            <span className="form-num">{index + 1}</span>
            {question.prompt}
          </legend>

          {question.kind === 'scale' && (
            <div className="scale">
              <span className="scale-end">{question.low}</span>
              <div className="scale-row" role="radiogroup">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={answers[question.id] === value}
                    className="scale-btn"
                    onClick={() => set(question.id, value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
              <span className="scale-end">{question.high}</span>
            </div>
          )}

          {question.kind === 'choice' && (
            <div className="choices" role="radiogroup">
              {question.options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={answers[question.id] === option.value}
                  className="choice-btn"
                  onClick={() => set(question.id, option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {question.kind === 'text' && (
            <textarea
              className="text-input"
              rows={3}
              value={(answers[question.id] as string | undefined) ?? ''}
              onChange={(event) => set(question.id, event.target.value)}
            />
          )}
        </fieldset>
      ))}

      <div className="form-foot">
        <button type="submit" className="primary-btn" disabled={!complete}>
          Send
        </button>
        {!complete && <span className="setup-hint">Answer every question to send.</span>}
      </div>
    </form>
  )
}
