import type { ReactElement } from 'react'
import { useIsWide } from '../../stores/view'

type Props = { title: string; isToday?: boolean }

export function ViewHeading({ title, isToday }: Props): ReactElement {
  // In wide windows the week in the title bar is the main heading
  const Heading = useIsWide() ? 'h2' : 'h1'
  return (
    <div className="view-heading">
      <Heading>{title}</Heading>
      {isToday && <span>Heute</span>}
    </div>
  )
}
