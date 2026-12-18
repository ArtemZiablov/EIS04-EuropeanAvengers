import { useEffect, useState } from 'react'
import StudentApp from './student/StudentApp'
import WizardApp from './wizard/WizardApp'

/** `#student` is the participant's window; anything else is the wizard console. */
function isStudent() {
  return window.location.hash === '#student'
}

export default function App() {
  const [student, setStudent] = useState(isStudent)

  useEffect(() => {
    const sync = () => setStudent(isStudent())
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    document.title = student ? 'Oral exam' : 'AI Examiner — Wizard'
  }, [student])

  return student ? <StudentApp /> : <WizardApp />
}
