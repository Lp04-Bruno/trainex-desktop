import { Tabs } from 'radix-ui'
import type { ReactElement } from 'react'
import { showArea, useIsWide, useView, type SettingsArea } from '../../stores/view'
import { Account } from './Account'
import { Files } from './Files'
import { General } from './General'
import { LocalData } from './LocalData'
import styles from './SettingsPage.module.css'

const AREAS: { value: SettingsArea; label: string; Content: () => ReactElement }[] = [
  { value: 'account', label: 'Konto', Content: Account },
  { value: 'general', label: 'Allgemein', Content: General },
  { value: 'files', label: 'Kalenderdateien', Content: Files },
  { value: 'data', label: 'Lokale Daten', Content: LocalData }
]

export function SettingsPage(): ReactElement {
  const area = useView((s) => s.area)
  const isWide = useIsWide()
  return (
    <main className={styles.settings} aria-label="Einstellungen" tabIndex={-1}>
      <Tabs.Root
        className={styles.layout}
        orientation={isWide ? 'vertical' : 'horizontal'}
        value={area}
        onValueChange={(next) => showArea(next as SettingsArea)}
      >
        <Tabs.List className={styles.areas} aria-label="Bereiche">
          {AREAS.map(({ value, label }) => (
            <Tabs.Trigger key={value} className={styles.area} value={value}>
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {AREAS.map(({ value, label, Content }) => (
          <Tabs.Content key={value} className={styles.content} value={value} tabIndex={-1}>
            <h2>{label}</h2>
            <Content />
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </main>
  )
}
