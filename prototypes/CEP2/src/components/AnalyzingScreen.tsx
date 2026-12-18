import { useEffect, useState } from 'react'

const STAGES = [
  'Transcribing your answers…',
  'Matching them against the topic list…',
  'Writing your card…',
]

const STAGE_MS = 1500
const TOTAL_MS = 5000

type Props = { onDone: () => void }

/** Five seconds of theatre between the last answer and the card. */
export default function AnalyzingScreen({ onDone }: Props) {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    const ticks = STAGES.map((_, index) =>
      window.setTimeout(() => setStage(index), index * STAGE_MS),
    )
    const finish = window.setTimeout(onDone, TOTAL_MS)
    return () => {
      ticks.forEach(window.clearTimeout)
      window.clearTimeout(finish)
    }
  }, [onDone])

  return (
    <div className="app app--fixed">
      <main className="analyzing">
        <div className="analyzing-orb" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <p className="analyzing-text" aria-live="polite">
          {STAGES[stage]}
        </p>
        <button type="button" className="text-link" onClick={onDone}>
          Skip
        </button>
      </main>
    </div>
  )
}
