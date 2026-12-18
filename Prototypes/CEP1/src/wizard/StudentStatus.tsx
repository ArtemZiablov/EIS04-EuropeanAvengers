export type StudentLink = { connected: boolean; ready: boolean }

function openStudentWindow() {
  window.open(`${window.location.pathname}#student`, 'cep1-student', 'popup,width=1100,height=760')
}

export default function StudentStatus({ student }: { student: StudentLink }) {
  const label = !student.connected
    ? 'Student window closed'
    : student.ready
      ? 'Student window ready'
      : 'Student has not pressed "I\'m ready"'
  const tone = !student.connected ? 'bad' : student.ready ? 'good' : 'warn'

  return (
    <>
      <span className={`chip status-${tone}`}>
        <span className="status-dot" aria-hidden="true" />
        {label}
      </span>
      {!student.connected && (
        <button type="button" className="ghost-btn" onClick={openStudentWindow}>
          Open student window
        </button>
      )}
    </>
  )
}
