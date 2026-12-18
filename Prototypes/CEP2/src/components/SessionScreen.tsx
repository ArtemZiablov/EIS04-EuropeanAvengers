import { useEffect, useRef, useState } from 'react'
import type { Pack } from '../data/packs'
import { MicIcon, SpeakerIcon, StopIcon } from './icons'

type Props = {
  pack: Pack
  onFinish: () => void
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function SessionScreen({ pack, onFinish }: Props) {
  const questions = pack.questions

  const [index, setIndex] = useState(0)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [answered, setAnswered] = useState<Record<string, number>>({})
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [speaking, setSpeaking] = useState(false)

  const question = questions[index]
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window
  const lastSpoken = useRef<string | null>(null)

  function speak(text: string) {
    if (!canSpeak || !text) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.96
    utterance.onstart = () => setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(utterance)
  }

  // The examiner reads each new question aloud, once.
  useEffect(() => {
    if (!autoSpeak || !canSpeak) return
    if (lastSpoken.current === question.id) return
    lastSpoken.current = question.id
    speak(question.prompt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, autoSpeak, canSpeak])

  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => setElapsed((t) => t + 1), 1000)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  function toggleRecording() {
    if (recording) {
      setRecording(false)
      setAnswered((prev) => ({ ...prev, [question.id]: elapsed }))
    } else {
      window.speechSynthesis?.cancel()
      setSpeaking(false)
      setElapsed(0)
      setRecording(true)
    }
  }

  function goNext() {
    setRecording(false)
    setElapsed(0)
    setIndex(Math.min(index + 1, questions.length - 1))
  }

  function finish() {
    window.speechSynthesis?.cancel()
    onFinish()
  }

  const recordedLength = answered[question.id]
  const isLast = index === questions.length - 1

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" aria-hidden="true" />
          AI Examiner
        </div>
        <div className="topbar-meta">
          <span className="chip">{pack.subject}</span>
          <span className="chip">Oral exam</span>
        </div>
      </header>

      <main className="session">
        <div className="session-body">
          <div
            className="progress"
            role="img"
            aria-label={`Question ${index + 1} of ${questions.length}`}
          >
            {questions.map((q, i) => (
              <span
                key={q.id}
                className={`progress-pip ${i < index ? 'done' : ''} ${i === index ? 'current' : ''}`}
              />
            ))}
          </div>

          <div>
            <div className="question-topic">
              Question {index + 1} of {questions.length} · {question.topic}
            </div>
            <h1 className="question-prompt">{question.prompt}</h1>
          </div>

          <div className="speak-row">
            <button
              type="button"
              className="ghost-btn"
              onClick={() => speak(question.prompt)}
              disabled={!canSpeak || recording}
            >
              <SpeakerIcon />
              {speaking ? 'Asking…' : 'Hear it again'}
            </button>
            <button
              type="button"
              className="ghost-btn"
              aria-pressed={autoSpeak}
              onClick={() => setAutoSpeak((v) => !v)}
              disabled={!canSpeak}
            >
              Read aloud {autoSpeak ? 'on' : 'off'}
            </button>
          </div>

          <div className="recorder">
            <button
              type="button"
              className={`mic-btn ${recording ? 'live' : ''}`}
              onClick={toggleRecording}
              aria-label={recording ? 'Stop answering' : 'Start answering'}
            >
              {recording ? <StopIcon /> : <MicIcon />}
            </button>

            <div className={`wave ${recording ? 'live' : ''}`} aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} />
              ))}
            </div>

            <div className="recorder-status" aria-live="polite">
              {recording
                ? `Listening — ${formatTime(elapsed)}`
                : recordedLength !== undefined
                  ? `Answer recorded — ${formatTime(recordedLength)}`
                  : 'Press to answer out loud'}
            </div>
          </div>
        </div>

        <div className="session-footer">
          {isLast ? (
            <button type="button" className="session-cta" onClick={finish}>
              Finish session
            </button>
          ) : (
            <>
              <button type="button" className="session-cta" onClick={goNext}>
                Next question
              </button>
              <button type="button" className="text-link" onClick={finish}>
                Finish session
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
