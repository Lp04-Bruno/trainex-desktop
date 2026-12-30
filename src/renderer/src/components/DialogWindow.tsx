import { Dialog } from 'radix-ui'
import { useRef, type ReactElement, type ReactNode } from 'react'
import { Icon } from './Icon'

export function DialogWindow(props: { title: string; children: ReactNode }): ReactElement {
  const content = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="dialog__back" />
      <Dialog.Content
        className="dialog"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          content.current?.focus()
        }}
      >
        <div className="dialog__head">
          <Dialog.Title>{props.title}</Dialog.Title>
          <Dialog.Close className="close" aria-label="Schließen">
            <Icon name="close" />
          </Dialog.Close>
        </div>
        <div className="dialog__content" ref={content} tabIndex={-1}>
          {props.children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}
