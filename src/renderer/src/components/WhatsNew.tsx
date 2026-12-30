import { Dialog } from 'radix-ui'
import { useEffect, useState, type ReactElement } from 'react'
import type { News } from '../../../shared/api'
import { dateFromDayKey } from '../../../shared/date'
import { DialogWindow } from './DialogWindow'

export function WhatsNew(): ReactElement {
  const [news, setNews] = useState<News[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    window.api
      .getNews()
      .then((found) => {
        if (found.length === 0) return
        setNews(found)
        setOpen(true)
      })
      .catch(console.error)
  }, [])

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <DialogWindow title="Das ist neu">
        {news.map((version) => (
          <VersionNews key={version.version} {...version} />
        ))}
      </DialogWindow>
    </Dialog.Root>
  )
}

function VersionNews({ version, day, intro, groups }: News): ReactElement {
  const date = dateFromDayKey(day).toLocaleDateString('de-DE', { dateStyle: 'long' })
  return (
    <section className="news">
      <h3>
        Version {version} <span className="hint">{date}</span>
      </h3>
      {intro && <p>{intro}</p>}
      {groups.map(({ title, items }) => (
        <div key={title}>
          <h4>{title}</h4>
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
