import { Dialog as RadixDialog } from 'radix-ui'
import { useRef, type ReactElement, type ReactNode } from 'react'
import { CloseButton } from './CloseButton'
import styles from './Dialog.module.css'

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: ReactNode
  children: ReactNode
}

export function Dialog({ title, open, onOpenChange, trigger, children }: Props): ReactElement {
  const content = useRef<HTMLDivElement>(null)
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <RadixDialog.Trigger asChild>{trigger}</RadixDialog.Trigger>}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.back} />
        <RadixDialog.Content
          className={styles.dialog}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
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
