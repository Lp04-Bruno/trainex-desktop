import type { ReactElement, ReactNode } from 'react'
import { exportEvents, importFile, useSchedule } from '../../stores/schedule'
import { setAnimations, setNotifyChanges, setTheme, useSettings } from '../../stores/settings'
import { setSyncDate, useSync } from '../../stores/sync'
import { Segments } from '../Segments'
import { LocalData } from './LocalData'
import { LoginForm } from './LoginForm'

export function SettingsPage(): ReactElement {
  return (
    <main className="settings" aria-label="Einstellungen" tabIndex={-1}>
      <div className="settings__panel">
        <div className="settings__subtitle">
          Melde dich an, um deinen Stundenplan direkt aus TraiNex zu laden.
        </div>

        <Section title="Login & Sync">
          <LoginForm />
        </Section>
        <Section title="Änderungen">
          <NotifySwitch />
        </Section>
        <Section title="Design">
          <ThemeChoice />
          <AnimationSwitch />
        </Section>
        <Section title="Tastenkürzel im Plan">
          <div>
            <b>←</b> und <b>→</b> blättern, <b>T</b> springt zu heute, <b>R</b> lädt den Stundenplan
            neu.
          </div>
        </Section>
        <Section title="Dateien">
          <Files />
        </Section>
        <Section title="Datum">
          <SyncDateFields />
        </Section>
        <Section title="Lokale Daten">
          <LocalData />
        </Section>
        <Section title="Info">
          <div className="settings__hint">
            Kontakt: <b>l.preusker@stud.phwt.de</b>
          </div>
          <div className="settings__hint">© {new Date().getFullYear()}</div>
          <div className="settings__hint">
            Lizenz: <b>All Rights Reserved</b> (Details in <b>LICENSE</b>).
          </div>
        </Section>
      </div>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className="settings__section">
      <h2 className="settings__sectionTitle">{title}</h2>
      {children}
    </section>
  )
}

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' }
] as const

function ThemeChoice(): ReactElement {
  const theme = useSettings((s) => s.theme)
  return (
    <div>
      <Segments label="Design" value={theme} options={THEMES} onChange={setTheme} />
    </div>
  )
}

function NotifySwitch(): ReactElement {
  const notifyChanges = useSettings((s) => s.notifyChanges)
  return (
    <>
      <label className="settings__checkbox">
        <input
          type="checkbox"
          checked={notifyChanges}
          onChange={(e) => void setNotifyChanges(e.target.checked)}
        />
        Änderungen der nächsten 7 Tage über Windows melden
      </label>
      <div className="settings__hint">
        Im Plan steht eine Änderung in jedem Fall am Termin, bis er vorbei ist.
      </div>
    </>
  )
}

function AnimationSwitch(): ReactElement {
  const animations = useSettings((s) => s.animations)
  return (
    <label className="settings__checkbox">
      <input
        type="checkbox"
        checked={animations}
        onChange={(e) => void setAnimations(e.target.checked)}
      />
      Animationen
    </label>
  )
}

function Files(): ReactElement {
  const empty = useSchedule((s) => s.events.length === 0)
  const busy = useSync((s) => s.busy)
  return (
    <>
      <div className="settings__row">
        <button className="btn btn--ghost" onClick={importFile} disabled={busy}>
          ICS importieren
        </button>
        <button
          className="btn btn--ghost"
          onClick={() => void exportEvents('json')}
          disabled={empty}
        >
          Export JSON
        </button>
        <button
          className="btn btn--ghost"
          onClick={() => void exportEvents('csv')}
          disabled={empty}
        >
          Export CSV
        </button>
      </div>
      <div className="settings__hint">
        Der Import ersetzt den angezeigten Stundenplan, der Export enthält jede Stunde einzeln wie
        in TraiNex.
      </div>
    </>
  )
}

const DATE_FIELDS = [
  { name: 'day', label: 'Tag', min: 1, max: 31 },
  { name: 'month', label: 'Monat', min: 1, max: 12 },
  { name: 'year', label: 'Jahr', min: 2000, max: 2100 }
] as const

function SyncDateFields(): ReactElement {
  const date = useSync((s) => s.date)
  return (
    <div className="settings__grid">
      <div className="sync__row">
        {DATE_FIELDS.map(({ name, label, min, max }) => (
          <input
            key={name}
            className="input input--small"
            type="number"
            value={date[name]}
            onChange={(e) => setSyncDate({ [name]: Number(e.target.value) })}
            min={min}
            max={max}
            aria-label={label}
          />
        ))}
      </div>
      <div className="settings__hint">Dieses Datum wird für das Laden aus TraiNex verwendet.</div>
    </div>
  )
}
