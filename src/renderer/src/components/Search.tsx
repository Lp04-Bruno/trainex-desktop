import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement
} from 'react'
import { formatDayShort, formatTime } from '../../../shared/date'
import type { Lesson } from '../../../shared/plan/lessons'
import { formatTermineCount } from '../../../shared/plan/trainexEvent'
import { classes } from '../lib/dom'
import { findLessons, markFound } from '../lib/search'
import { subjectKey } from '../lib/subjectColors'
import { useNow, useSchedule } from '../stores/schedule'
import { openLesson, useView } from '../stores/view'
import styles from './Search.module.css'
import { Dialog } from './ui/Dialog'
import { Icon } from './ui/Icon'

const MOST = 50

const close = (): void => useView.setState({ searching: false })

export function Search(): ReactElement {
  const open = useView((s) => s.searching)
  return (
    <Dialog bare title="Suche" open={open} onOpenChange={close}>
      <SearchBox />
    </Dialog>
  )
}

function SearchBox(): ReactElement {
  const days = useSchedule((s) => s.days)
  const now = useNow()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const { ahead, past } = findLessons(days, query, now)
  const found = [...ahead, ...past]
  const shown = found.slice(0, MOST)

  const choose = (lesson: Lesson): void => {
    close()
    openLesson(lesson)
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) setActive((active + step + shown.length) % Math.max(shown.length, 1))
    else if (event.key === 'Enter' && shown[active]) choose(shown[active])
    else return
    event.preventDefault()
  }

  return (
    <>
      <label className={styles.field}>
        <Icon name="search" />
        <input
          role="combobox"
          aria-label="Suchen"
          aria-expanded={shown.length > 0}
          aria-controls="found"
          aria-activedescendant={shown[active] && `found-${active}`}
          placeholder="Fach, Raum oder Lehrende"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {query.trim() && (
        <div className={styles.results}>
          <div id="found" role="listbox" aria-label="Treffer">
            {shown.map((lesson, i) => (
              <Hit
                key={lesson.id}
                id={`found-${i}`}
                lesson={lesson}
                query={query}
                isActive={i === active}
                isFirstPast={lesson === past[0]}
                onChoose={() => choose(lesson)}
              />
            ))}
          </div>
          <div className={styles.rest} role="status">
            {found.length === 0 && 'Nichts gefunden'}
            {found.length > MOST && `und ${formatTermineCount(found.length - MOST)} mehr`}
          </div>
        </div>
      )}
    </>
  )
}

type HitProps = {
  id: string
  lesson: Lesson
  query: string
  isActive: boolean
  isFirstPast: boolean
  onChoose: () => void
}

function Hit({ id, lesson, query, isActive, isFirstPast, onChoose }: HitProps): ReactElement {
  const { name, module, note, start, room, lecturer, cancelled } = lesson
  const color = useSchedule((s) => s.colors[subjectKey(lesson.subject)])
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isActive) row.current?.scrollIntoView({ block: 'nearest' })
  }, [isActive])

  const place = [room?.number, room?.building].filter(Boolean).join(' ')
  const details = [cancelled && 'Abgesagt', module, place, lecturer].filter(Boolean).join(' · ')
  return (
    <>
      {isFirstPast && <div className={styles.past}>Vorbei</div>}
      <div
        ref={row}
        id={id}
        role="option"
        aria-selected={isActive}
        className={classes(styles.hit, isActive && styles.active)}
        style={{ '--ink': `var(--subject-${color})` } as CSSProperties}
        onClick={onChoose}
      >
        <span className={styles.when}>
          {formatDayShort(new Date(start))}
          <b>{formatTime(start)}</b>
        </span>
        <span>
          <b className={styles.name}>
            <Found query={query}>{[name, note].filter(Boolean).join(', ')}</Found>
          </b>
          <Found query={query}>{details}</Found>
        </span>
      </div>
    </>
  )
}

function Found({ query, children }: { query: string; children: string }): ReactElement {
  return (
    <>
      {markFound(children, query).map(({ text, found }, i) =>
        found ? <mark key={i}>{text}</mark> : text
      )}
    </>
  )
}
