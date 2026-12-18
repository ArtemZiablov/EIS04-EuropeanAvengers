import { GRADES } from '../data/packs'
import ScrollArea from './ScrollArea'

type Props = { grade: string; subject: string }

export default function CardA({ grade, subject }: Props) {
  return (
    <section className="card" aria-label="Card A: grade only">
      <div className="card-head">
        <span className="card-tag">Card A</span>
        <h2 className="card-title">Your result</h2>
      </div>
      <ScrollArea>
        <div className="grade-wrap">
          <div className="grade">{grade}</div>
          <div className="grade-caption">{subject} · oral exam</div>
          <div className="grade-scale" aria-hidden="true">
            {GRADES.map((letter) => (
              <span key={letter} className={letter === grade ? 'on' : ''}>
                {letter}
              </span>
            ))}
          </div>
        </div>
      </ScrollArea>
    </section>
  )
}
