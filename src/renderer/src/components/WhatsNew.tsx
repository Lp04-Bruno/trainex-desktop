import { useEffect, useState, type ReactElement } from 'react'
import type { News } from '../../../shared/api'
import { dateFromDayKey } from '../../../shared/date'
import { Dialog } from './ui/Dialog'
import { Hint } from './ui/Display'
import styles from './WhatsNew.module.css'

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
    <Dialog title="Das ist neu" open={open} onOpenChange={setOpen}>
      {news.map((version) => (
        <VersionNews key={version.version} {...version} />
      ))}
    </Dialog>
  )
}

function VersionNews({ version, day, intro, groups }: News): ReactElement {
  const date = dateFromDayKey(day).toLocaleDateString('de-DE', { dateStyle: 'long' })
  return (
    <section className={styles.news}>
      <h3>
        Version {version} <Hint>{date}</Hint>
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
