import { PACKS, type Pack } from '../data/packs'

type Props = {
  selected: Pack | undefined
  onSelect: (packId: string) => void
  onStart: () => void
}

export default function ChooseScreen({ selected, onSelect, onStart }: Props) {
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          AI Examiner
        </div>
        <div className="topbar-meta">
          <span className="chip">Choose a session</span>
        </div>
      </header>

      <main className="choose">
        <div className="choose-intro">
          <h1 className="choose-title">Pick the participant's field</h1>
          <p className="choose-lead">
            Four questions, easy first. Give each participant the set that matches what they
            actually studied — they need to be able to be <em>wrong</em> about it.
          </p>
        </div>

        <div className="pack-grid" role="radiogroup" aria-label="Session topic">
          {PACKS.map((pack) => {
            const active = selected?.id === pack.id
            return (
              <button
                key={pack.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`pack ${active ? 'on' : ''}`}
                onClick={() => onSelect(pack.id)}
                onDoubleClick={onStart}
              >
                <span className="pack-field">{pack.field}</span>
                <span className="pack-blurb">{pack.blurb}</span>
                <ol className="pack-topics">
                  {pack.questions.map((question) => (
                    <li key={question.id}>{question.topic}</li>
                  ))}
                </ol>
              </button>
            )
          })}
        </div>

        <div className="choose-footer">
          <button type="button" className="primary-btn" onClick={onStart} disabled={!selected}>
            {selected ? `Start ${selected.field.toLowerCase()} session` : 'Start session'}
          </button>
          {!selected && <span className="setup-hint">Choose a field to begin.</span>}
        </div>
      </main>
    </div>
  )
}
