import { useEffect, useRef, useState } from 'react'
import { useChannel, type StudentState, type ToStudent, type ToWizard } from '../lib/channel'
import { canSpeak, speakLine } from '../lib/speech'
import { questionsFor, type Answers } from '../questionnaire'
import QuestionnaireForm from './QuestionnaireForm'
import ResultsView from './ResultsView'

type Submitted = { sessionId: string; answers: Answers }

/**
 * What the participant sees: an examiner that speaks, and nothing that hints at
 * the person choosing its lines.
 */
export default function StudentApp() {
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<StudentState | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [caption, setCaption] = useState('')
  const [submitted, setSubmitted] = useState<Submitted | null>(null)
  const readyRef = useRef(false)
  const currentLine = useRef<string | null>(null)

  const post = useChannel<ToStudent, ToWizard>((message) => {
    switch (message.type) {
      case 'state':
        setState(message.state)
        // Resend until the wizard has stored the answers and moved us to the results.
        if (message.state.screen === 'questionnaire' && submitted?.sessionId === message.state.sessionId) {
          post({ type: 'questionnaire', ...submitted })
        }
        break
      case 'say':
        say(message.lineId, message.text, message.voiceURI, message.rate)
        break
      case 'stop':
        stop()
        break
    }
  })

  function finishLine(lineId: string) {
    if (currentLine.current !== lineId) return
    currentLine.current = null
    setSpeaking(false)
    post({ type: 'speech', lineId, phase: 'end' })
  }

  function say(lineId: string, text: string, voiceURI: string | null, rate: number) {
    if (!canSpeak) return
    if (currentLine.current) finishLine(currentLine.current)
    window.speechSynthesis.cancel()
    currentLine.current = lineId
    setCaption(text)
    speakLine(text, {
      voiceURI,
      rate,
      onStart: () => {
        if (currentLine.current !== lineId) return
        setSpeaking(true)
        post({ type: 'speech', lineId, phase: 'start' })
      },
      onEnd: () => finishLine(lineId),
    })
  }

  function stop() {
    if (currentLine.current) finishLine(currentLine.current)
    window.speechSynthesis?.cancel()
  }

  // Lets the wizard see that this window is open and has been clicked.
  useEffect(() => {
    const announce = () => post({ type: 'presence', ready: readyRef.current })
    announce()
    const timer = window.setInterval(announce, 2000)
    return () => window.clearInterval(timer)
  }, [post])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const sessionId = state?.sessionId ?? null
  useEffect(() => setCaption(''), [sessionId])

  function begin() {
    // The click is the user activation Chrome needs before it lets the page speak.
    readyRef.current = true
    setReady(true)
    post({ type: 'presence', ready: true })
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  function submit(answers: Answers) {
    if (!sessionId) return
    const record = { sessionId, answers }
    setSubmitted(record)
    post({ type: 'questionnaire', ...record })
  }

  if (!ready) {
    return (
      <div className="student">
        <div className="student-center">
          <Orb speaking={false} />
          <h1 className="student-title">Oral exam</h1>
          <p className="student-lead">
            An examiner will ask you questions out loud. Answer by speaking, in your own words.
          </p>
          <button type="button" className="primary-btn" onClick={begin}>
            I'm ready
          </button>
        </div>
      </div>
    )
  }

  const screen = state?.screen ?? 'waiting'
  const answered = submitted !== null && submitted.sessionId === sessionId

  if (screen === 'results' && state?.results) {
    return (
      <div className="student student--scroll">
        <ResultsView results={state.results} fieldName={state.fieldName} />
      </div>
    )
  }

  if (screen === 'results' || (screen === 'questionnaire' && answered)) {
    return (
      <div className="student">
        <div className="student-center">
          <h1 className="student-title">Thank you</h1>
          <p className="student-lead">Your answers are saved. Your results are on their way…</p>
        </div>
      </div>
    )
  }

  // The closing line finishes before the form replaces the examiner.
  if (screen === 'questionnaire' && !speaking) {
    return (
      <div className="student student--scroll">
        <QuestionnaireForm
          key={sessionId}
          questions={questionsFor(state?.sessionNumber ?? 1)}
          onSubmit={submit}
        />
      </div>
    )
  }

  const inExam = screen === 'exam' || screen === 'questionnaire'

  return (
    <div className="student">
      <div className="student-center">
        <Orb speaking={speaking} />
        <p className="student-status" aria-live="polite">
          {!inExam ? 'The examiner will begin in a moment.' : speaking ? 'Examiner speaking' : 'Listening…'}
        </p>
        {inExam && state?.showCaptions && caption && <p className="student-caption">{caption}</p>}
      </div>
      {state?.fieldName && <div className="student-foot">Oral exam · {state.fieldName}</div>}
    </div>
  )
}

function Orb({ speaking }: { speaking: boolean }) {
  return (
    <div className={`orb ${speaking ? 'speaking' : ''}`} aria-hidden="true">
      <span className="orb-core" />
    </div>
  )
}
