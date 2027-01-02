import { Dialog as RadixDialog } from 'radix-ui'
import { useRef, type ReactElement, type ReactNode } from 'react'
import { classes, keepFocus } from '../../lib/dom'
import { CloseButton } from './Button'
import styles from './Dialog.module.css'

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: ReactNode
  bare?: boolean
  children: ReactNode
}

export function Dialog(props: Props): ReactElement {
  const { title, open, onOpenChange, trigger, bare, children } = props
  const content = useRef<HTMLDivElement>(null)
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.back} />
        <RadixDialog.Content
          className={classes(styles.dialog, bare && styles.bare)}
          aria-describedby={undefined}
          onCloseAutoFocus={keepFocus}
          onOpenAutoFocus={(event) => {
            if (bare) return
            event.preventDefault()
            content.current?.focus()
          }}
        >
          <div className={styles.head}>
            <RadixDialog.Title>{title}</RadixDialog.Title>
            <RadixDialog.Close asChild>
              <CloseButton aria-label="Schließen" />
            </RadixDialog.Close>
          </div>
          <div className={styles.content} ref={content} tabIndex={-1}>
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
