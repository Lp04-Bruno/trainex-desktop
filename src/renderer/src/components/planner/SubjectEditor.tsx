import { Popover } from 'radix-ui'
import { useState, type CSSProperties, type ReactElement } from 'react'
import type { SubjectLook } from '../../../../shared/settings'
import { COLOR_NAMES, subjectKey } from '../../lib/subjectColors'
import { changeSubject, useSchedule } from '../../stores/schedule'
import { useView, type Editing } from '../../stores/view'
import { Button } from '../ui/Button'
import { Field } from '../ui/Form'
import styles from './SubjectEditor.module.css'

const TITLE_BAR = 48
const HEIGHT = 224

// In a small window it fits neither below nor above the lesson and has to cover it
function anchorOf(place: DOMRect): DOMRect {
  const lowest = window.innerHeight - HEIGHT
  const fits = place.bottom <= lowest || place.top >= TITLE_BAR + HEIGHT
  return fits ? place : new DOMRect(place.x, lowest, place.width, 0)
}

const close = (): void => useView.setState({ editing: null })

export function SubjectEditor(): ReactElement | null {
  const editing = useView((s) => s.editing)
  if (!editing) return null
  return (
    <Popover.Root open modal onOpenChange={close}>
      <Popover.Anchor
        virtualRef={{ current: { getBoundingClientRect: () => anchorOf(editing.place) } }}
      />
      <Popover.Portal>
        <Popover.Content
          className={styles.editor}
          aria-label="Name und Farbe"
          align="start"
          sideOffset={6}
          collisionPadding={{ top: TITLE_BAR, right: 12, bottom: 0, left: 12 }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            editing.from.focus()
          }}
        >
          <NameAndColor {...editing} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function NameAndColor({ subject }: Editing): ReactElement {
  const look = useSchedule((s) => s.subjects[subject])
  const color = useSchedule((s) => s.colors[subjectKey(subject)])
  const [name, setName] = useState(look?.name ?? subject)

  const change = (changes: SubjectLook): void =>
    void changeSubject(subject, { ...look, ...changes })
  const rename = (wanted: string): void => {
    setName(wanted)
    const own = wanted.trim()
    change({ name: own && own !== subject ? own : undefined })
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <Field label="Name" value={name} placeholder={subject} maxLength={60} onChange={rename} />
      <fieldset className={styles.colors}>
        <legend>Farbe</legend>
        {COLOR_NAMES.map((label, i) => (
          <input
            key={label}
            type="radio"
            name="color"
            title={label}
            aria-label={label}
            style={{ '--ink': `var(--subject-${i + 1})` } as CSSProperties}
            checked={color === i + 1}
            onChange={() => change({ color: i + 1 })}
          />
        ))}
      </fieldset>
      <div className={styles.buttons}>
        <Button
          type="button"
          variant="link"
          disabled={!look}
          onClick={() => {
            setName(subject)
            void changeSubject(subject, {})
          }}
        >
          Zurücksetzen
        </Button>
        <Button>Fertig</Button>
      </div>
    </form>
  )
}
