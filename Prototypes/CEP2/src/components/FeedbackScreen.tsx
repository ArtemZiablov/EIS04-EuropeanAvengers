import { useState } from 'react'
import type { Pack } from '../data/packs'
import CardA from './CardA'
import CardB from './CardB'

type View = 'a' | 'b' | 'both'

type Props = {
  pack: Pack
  onRestart: () => void
}

export default function FeedbackScreen({ pack, onRestart }: Props) {
  // The protocol gives each student one card; "both" is the side-by-side
  // comparison view from the Figma frame, for the debrief afterwards.
  const [view, setView] = useState<View>('both')

  return (
    <div className="app app--fixed">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          AI Examiner
        </div>
        <div className="topbar-meta">
          <span className="chip">{pack.subject}</span>
          <span className="chip">Session complete</span>
        </div>
      </header>

      <main className="feedback">
        <div className="feedback-head">
          <div>
            <h1 className="feedback-title">Session feedback</h1>
            <p className="feedback-sub">
              {pack.questions.length} questions answered out loud
            </p>
          </div>

          <div className="segmented" role="group" aria-label="Which card to show">
            {(
              [
                ['a', 'Card A'],
                ['b', 'Card B'],
                ['both', 'Both'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className={`cards ${view === 'both' ? '' : 'single'}`}>
          {view !== 'b' && <CardA grade={pack.grade} subject={pack.subject} />}
          {view !== 'a' && <CardB questions={pack.questions} tip={pack.tip} />}
        </div>

        <div className="feedback-footer">
          <button type="button" className="ghost-btn" onClick={onRestart}>
            New session
          </button>
        </div>
      </main>
    </div>
  )
}
