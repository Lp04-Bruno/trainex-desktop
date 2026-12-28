import React from 'react'
import {
  addDays,
  dateFromDayKey,
  dayKeyFromDate,
  dayKeyFromIso,
  formatDayLabel,
  formatRelativeInGerman,
  formatSavedAt,
  formatStamp,
  formatTime,
  pickDayKey
} from './lib/date'
import type { SyncProblem } from '../../shared/api'
import { eventsToCsv } from './lib/exportEvents'
import { parseIcsToEvents, type TrainexEvent } from './lib/ics/parseIcs'

type DayBucket = {
  key: string
  date: Date
  events: TrainexEvent[]
}

function formatTermineCount(count: number): string {
  return count === 1 ? '1 Termin' : `${count} Termine`
}

function parseTrainexSummary(summary: string): { subject: string; room: string | null } {
  const parts = summary
    .split(' - ')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => p.replace(/\s+/g, '').toLowerCase() !== 'phwt_trainex')

  if (parts.length === 0) return { subject: summary.trim(), room: null }
  const subject = parts[0] ?? summary.trim()
  const room = parts.length >= 2 ? (parts[1] ?? null) : null
  return { subject, room }
}

function extractProfessor(description: string | undefined): string | null {
  if (!description) return null
  const flat = description.replace(/\s+/g, ' ').trim()

  const m = flat.match(/\/([^/]+?)\s+ab\s+\d{1,2}:\d{2}/i)
  if (m?.[1]) return m[1].trim()

  const beforeAb = flat.split(/\s+ab\s+\d{1,2}:\d{2}(?:\s+uhr)?/i)[0] ?? flat
  const slashIdx = beforeAb.lastIndexOf('/')
  if (slashIdx >= 0) {
    const candidate = beforeAb.slice(slashIdx + 1).trim()
    if (candidate && candidate.length <= 80) return candidate
  }

  return null
}

function hasTrainexCheckNote(description: string | undefined): boolean {
  if (!description) return false
  return /Aktuelle\s+Termine\s+immer\s+im\s+TraiNex\s+prüfen\.?/i.test(description)
}

function kindLabelFromEvent(ev: TrainexEvent): {
  noun: 'Termin' | 'Vorlesung'
  nextPrefix: string
} {
  const summary = (ev.summary ?? '').toLowerCase()
  const cats = (ev.categories ?? []).map((c) => c.toLowerCase())
  const isVorlesung =
    cats.some((c) => c.includes('vorlesung')) ||
    summary.includes('vorlesung') ||
    /\bvl\b/.test(summary)

  if (isVorlesung) return { noun: 'Vorlesung', nextPrefix: 'Nächste Vorlesung' }
  return { noun: 'Termin', nextPrefix: 'Nächster Termin' }
}

function App(): React.ReactElement {
  const [events, setEvents] = React.useState<TrainexEvent[]>([])
  const [status, setStatus] = React.useState<string>('Noch keine Datei geladen.')
  const [selectedDayKey, setSelectedDayKey] = React.useState<string | null>(null)
  const [activeView, setActiveView] = React.useState<'planner' | 'settings'>('planner')
  const [hasLoadedOnce, setHasLoadedOnce] = React.useState<boolean>(false)
  const [lastLoadSource, setLastLoadSource] = React.useState<
    'none' | 'import' | 'cache' | 'sync' | 'reload' | 'auto'
  >('none')
  const today = React.useMemo(() => new Date(), [])
  const [syncUsername, setSyncUsername] = React.useState<string>('')
  const [syncPassword, setSyncPassword] = React.useState<string>('')
  const [passwordEditMode, setPasswordEditMode] = React.useState<boolean>(false)
  const [syncDay, setSyncDay] = React.useState<number>(today.getDate())
  const [syncMonth, setSyncMonth] = React.useState<number>(today.getMonth() + 1)
  const [syncYear, setSyncYear] = React.useState<number>(today.getFullYear())
  const [syncBusy, setSyncBusy] = React.useState<boolean>(false)
  const [savePassword, setSavePassword] = React.useState<boolean>(false)
  const [autoRefreshEnabled, setAutoRefreshEnabled] = React.useState<boolean>(false)
  const [canEncrypt, setCanEncrypt] = React.useState<boolean>(false)
  const [hasSavedPassword, setHasSavedPassword] = React.useState<boolean>(false)
  const [lastReloadSuccessMs, setLastReloadSuccessMs] = React.useState<number>(0)
  const [cooldownNowMs, setCooldownNowMs] = React.useState<number>(0)
  const [syncProblem, setSyncProblem] = React.useState<SyncProblem | null>(null)
  const [troubleshooting, setTroubleshooting] = React.useState<boolean>(false)
  const [savedAt, setSavedAt] = React.useState<number | null>(null)
  // The current time for rendering, refreshed every minute (render itself must not read the clock)
  const [nowMs, setNowMs] = React.useState<number>(() => Date.now())
  const syncBusyRef = React.useRef<boolean>(false)
  const [verifiedCredKey, setVerifiedCredKey] = React.useState<string>('')
  const [loadedSettings, setLoadedSettings] = React.useState<{
    username: string
    hasSavedPassword: boolean
    autoRefreshEnabled: boolean
  } | null>(null)

  const [lastAutoUpdateAt, setLastAutoUpdateAt] = React.useState<Date | null>(null)

  const [toast, setToast] = React.useState<{
    kind: 'error' | 'success' | 'info'
    message: string
  } | null>(null)
  const [toastVisible, setToastVisible] = React.useState<boolean>(false)
  const toastTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    if (lastReloadSuccessMs === 0) return
    const id = window.setInterval(() => {
      const now = Date.now()
      setCooldownNowMs(now)
      if (now - lastReloadSuccessMs >= 5 * 60 * 1000) window.clearInterval(id)
    }, 1_000)
    return () => {
      window.clearInterval(id)
    }
  }, [lastReloadSuccessMs])

  React.useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now())
    }, 60_000)
    return () => {
      window.clearInterval(id)
    }
  }, [])

  const showToast = React.useCallback(
    (kind: 'error' | 'success' | 'info', message: string): void => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }

      setToast({ kind, message })
      setToastVisible(true)

      toastTimerRef.current = window.setTimeout(() => {
        setToastVisible(false)
        toastTimerRef.current = window.setTimeout(() => {
          setToast(null)
          toastTimerRef.current = null
        }, 250)
      }, 6_000)
    },
    []
  )

  const showErrorToast = React.useCallback(
    (message: string): void => {
      showToast('error', message)
    },
    [showToast]
  )

  const showSuccessToast = React.useCallback(
    (message: string): void => {
      showToast('success', message)
    },
    [showToast]
  )

  const showInfoToast = React.useCallback(
    (message: string): void => {
      showToast('info', message)
    },
    [showToast]
  )

  const currentCredKey = `${syncUsername}\n${syncPassword}`
  const credentialsVerified = verifiedCredKey.length > 0 && verifiedCredKey === currentCredKey

  const passwordMask = '••••••••'
  const passwordMaskedPlaceholder =
    hasSavedPassword && syncPassword.length === 0 && !passwordEditMode
  const passwordFieldValue = passwordMaskedPlaceholder ? passwordMask : syncPassword

  const getTodayParts = React.useCallback((): { day: number; month: number; year: number } => {
    const d = new Date()
    return { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() }
  }, [])

  React.useEffect(() => {
    const mkKey = (d: { day: number; month: number; year: number }): string =>
      `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

    let lastKey = mkKey(getTodayParts())
    const id = window.setInterval(() => {
      const nowParts = getTodayParts()
      const key = mkKey(nowParts)
      if (key === lastKey) return
      lastKey = key
      setSyncDay(nowParts.day)
      setSyncMonth(nowParts.month)
      setSyncYear(nowParts.year)
      showInfoToast('Datum wurde auf heute aktualisiert.')
    }, 60_000)

    return () => {
      window.clearInterval(id)
    }
  }, [getTodayParts, showInfoToast])

  const applyIcsContent = React.useCallback(
    (
      content: string,
      source: 'import' | 'cache' | 'sync' | 'reload' | 'auto',
      loadedAt = Date.now()
    ): void => {
      const parsed = parseIcsToEvents(content)
      setEvents(parsed)
      setStatus(
        parsed.length === 0
          ? 'Geladen: 0 Termine (ICS evtl. leer/inkompatibel – bitte erneut laden)'
          : `Geladen: ${formatTermineCount(parsed.length)}`
      )
      setSavedAt(loadedAt)
      // A refresh of the same schedule keeps the day the user is looking at
      const keepDay = source === 'sync' || source === 'reload' || source === 'auto'
      const dayKey = pickDayKey(
        parsed.map((ev) => dayKeyFromIso(ev.start)),
        dayKeyFromDate(new Date())
      )
      setSelectedDayKey((current) => (keepDay && current ? current : dayKey))
      setHasLoadedOnce(true)
      setLastLoadSource(source)
      console.log('Parsed events:', parsed)
    },
    []
  )

  React.useEffect(() => {
    let didSet = false

    const init = async (): Promise<void> => {
      try {
        const s = await window.api.getSettings()
        setCanEncrypt(s.canEncrypt)
        setAutoRefreshEnabled(s.autoRefreshEnabled)
        setHasSavedPassword(s.hasSavedPassword)
        setSavePassword(s.hasSavedPassword)
        setTroubleshooting(s.troubleshooting)
        setLoadedSettings({
          username: s.username ?? '',
          hasSavedPassword: s.hasSavedPassword,
          autoRefreshEnabled: s.autoRefreshEnabled
        })
        if (s.username) {
          setSyncUsername(s.username)
          didSet = true
        }
      } catch {
        /* ignore */
      }

      // Up to 0.1.4 the name was kept here, now it is part of the settings
      try {
        const saved = window.localStorage.getItem('trainex.sync.username')
        window.localStorage.removeItem('trainex.sync.username')
        if (saved && !didSet) setSyncUsername(saved)
      } catch {
        /* ignore */
      }
    }

    void init()
  }, [])

  // Show the saved schedule right away, without waiting for TraiNex
  React.useEffect(() => {
    let cancelled = false
    const loadSaved = async (): Promise<void> => {
      try {
        const saved = await window.api.loadLastIcs()
        if (saved && !cancelled) applyIcsContent(saved.text, 'cache', saved.savedAt)
      } catch (e) {
        console.error(e)
        if (!cancelled) setStatus('Gespeicherter Stundenplan konnte nicht gelesen werden.')
      }
    }
    void loadSaved()
    return () => {
      cancelled = true
    }
  }, [applyIcsContent])

  React.useEffect(() => {
    syncBusyRef.current = syncBusy
  }, [syncBusy])

  React.useEffect(() => {
    const unsub = window.api.onSyncStatus((text) => {
      if (!syncBusyRef.current) return
      setStatus(text)
    })
    return () => {
      unsub()
    }
  }, [])

  React.useEffect(() => {
    const unsub = window.api.onSyncResult((payload) => {
      if (!payload.ok) return
      if (payload.source !== 'auto') return
      try {
        applyIcsContent(payload.icsText, 'auto')
        setLastAutoUpdateAt(new Date())
      } catch (e) {
        console.error(e)
        setStatus('Auto-Update: Fehler beim Parsen. Siehe Konsole.')
      }
    })

    return () => {
      unsub()
    }
  }, [applyIcsContent])

  React.useEffect(() => {
    void window.api.getSyncProblem().then(setSyncProblem)
    return window.api.onSyncProblem(setSyncProblem)
  }, [])

  const openFile = async (): Promise<void> => {
    const content = await window.api.openIcsFile()
    if (!content) return

    try {
      applyIcsContent(content, 'import')
    } catch (e) {
      console.error(e)
      setStatus('Fehler beim Parsen der ICS-Datei. Siehe Konsole.')
      showErrorToast('Fehler beim Parsen der ICS-Datei.')
    }
  }

  const clearCache = async (): Promise<void> => {
    const ok = await window.api.clearCache()
    if (!ok) {
      setStatus('Cache konnte nicht gelöscht werden.')
      showErrorToast('Cache konnte nicht gelöscht werden.')
      return
    }
    setEvents([])
    setSelectedDayKey(null)
    setHasLoadedOnce(false)
    setLastLoadSource('none')
    setStatus('Gespeicherter Stundenplan gelöscht.')
  }

  const clearAllData = async (): Promise<void> => {
    try {
      // The window starts over afterwards
      await window.api.clearAllData()
    } catch (e) {
      console.error(e)
      showErrorToast('Es konnten nicht alle Daten gelöscht werden.')
    }
  }

  const showLog = async (): Promise<void> => {
    if (!(await window.api.showLog())) showInfoToast('Es gibt noch kein Log.')
  }

  const changeTroubleshooting = async (enabled: boolean): Promise<void> => {
    setTroubleshooting(enabled)
    await window.api.setTroubleshooting(enabled)
  }

  const syncNow = async (): Promise<void> => {
    if (!syncUsername) {
      setStatus('Bitte Login eingeben.')
      showErrorToast('Bitte Login eingeben.')
      return
    }

    const usernameMatchesSaved =
      loadedSettings !== null && syncUsername.trim() === (loadedSettings.username ?? '').trim()
    const canUseSavedCredentials = hasSavedPassword && usernameMatchesSaved
    const shouldUseSaved = syncPassword.length === 0 && canUseSavedCredentials

    if (syncPassword.length === 0 && hasSavedPassword && !usernameMatchesSaved) {
      setStatus('Login wurde geändert. Bitte speichern oder Passwort neu eingeben.')
      showErrorToast('Login wurde geändert. Bitte speichern oder Passwort neu eingeben.')
      return
    }

    if (!shouldUseSaved && syncPassword.length === 0) {
      setStatus('Bitte Passwort eingeben.')
      showErrorToast('Bitte Passwort eingeben.')
      return
    }

    setSyncBusy(true)
    setStatus('Sync läuft…')
    try {
      const res = shouldUseSaved
        ? await window.api.syncTrainexIcsSaved({
            day: syncDay,
            month: syncMonth,
            year: syncYear
          })
        : await window.api.syncTrainexIcs({
            username: syncUsername,
            password: syncPassword,
            day: syncDay,
            month: syncMonth,
            year: syncYear
          })

      if (!res.ok) {
        setStatus(res.error)
        showErrorToast(res.error)
        return
      }

      applyIcsContent(res.icsText, 'sync')
      if (!shouldUseSaved) {
        setVerifiedCredKey(currentCredKey)
        setLoadedSettings((s) => (s && !s.hasSavedPassword ? { ...s, username: syncUsername } : s))
      }
      showSuccessToast('Stundenplan geladen. Du kannst ihn jetzt in der Startseite ansehen.')
    } catch (e) {
      console.error(e)
      setStatus('Sync fehlgeschlagen. Siehe Konsole.')
      showErrorToast('Sync fehlgeschlagen.')
    } finally {
      setSyncBusy(false)
    }
  }

  const syncSavedNow = async (): Promise<void> => {
    const now = Date.now()
    if (now - lastReloadSuccessMs < 5 * 60 * 1000) {
      const remainingMs = 5 * 60 * 1000 - (now - lastReloadSuccessMs)
      const remainingMin = Math.ceil(remainingMs / 60_000)
      setStatus(
        `Bitte warte noch ${remainingMin} min, bevor du erneut neu lädst (5 Minuten Cooldown).`
      )
      return
    }

    setSyncBusy(true)
    setStatus('Stundenplan wird geladen…')
    try {
      const res = await window.api.syncTrainexIcsSaved({
        day: syncDay,
        month: syncMonth,
        year: syncYear
      })

      if (!res.ok) {
        setStatus(res.error)
        showErrorToast(res.error)
        return
      }

      applyIcsContent(res.icsText, 'reload')
      setLastReloadSuccessMs(now)
      showSuccessToast('Stundenplan erfolgreich aktualisiert.')
    } catch (e) {
      console.error(e)
      setStatus('Aktualisierung fehlgeschlagen. Siehe Konsole.')
      showErrorToast('Aktualisierung fehlgeschlagen.')
    } finally {
      setSyncBusy(false)
    }
  }

  const reloadCooldownMs = 5 * 60 * 1000
  const reloadRemainingMs =
    lastReloadSuccessMs > 0
      ? Math.max(
          0,
          reloadCooldownMs - (Math.max(cooldownNowMs, lastReloadSuccessMs) - lastReloadSuccessMs)
        )
      : 0
  const reloadCoolingDown = reloadRemainingMs > 0
  const reloadRemainingMin = reloadCoolingDown ? Math.ceil(reloadRemainingMs / 60_000) : 0

  const statusDisplay = React.useMemo(() => {
    if (savedAt !== null && status.startsWith('Geladen:')) {
      return `${status}, Stand: ${formatSavedAt(savedAt, new Date(nowMs))}`
    }
    return status
  }, [savedAt, status, nowMs])

  const saveSettings = async (): Promise<void> => {
    const wantsPassword = savePassword
    const autoEnabled = autoRefreshEnabled

    if (wantsPassword && !canEncrypt) {
      setStatus('Verschlüsselung ist auf diesem System nicht verfügbar.')
      showErrorToast('Verschlüsselung ist auf diesem System nicht verfügbar.')
      return
    }

    if (wantsPassword && !hasSavedPassword && !credentialsVerified) {
      setStatus(
        'Bitte zuerst einmal erfolgreich synchronisieren, bevor du die Login-Daten speicherst.'
      )
      showErrorToast(
        'Bitte zuerst einmal erfolgreich synchronisieren, bevor du die Login-Daten speicherst.'
      )
      return
    }

    const passwordToSave = syncPassword ? syncPassword : undefined

    setStatus('Einstellungen werden gespeichert…')
    try {
      const res = await window.api.setSettings({
        username: syncUsername,
        savePassword: wantsPassword,
        password: passwordToSave,
        autoRefreshEnabled: autoEnabled
      })

      if (!res.ok) {
        setStatus(res.error)
        showErrorToast(res.error)
        return
      }

      setCanEncrypt(res.settings.canEncrypt)
      setHasSavedPassword(res.settings.hasSavedPassword)
      setSavePassword(res.settings.hasSavedPassword)
      setAutoRefreshEnabled(res.settings.autoRefreshEnabled)
      setLoadedSettings({
        username: res.settings.username ?? '',
        hasSavedPassword: res.settings.hasSavedPassword,
        autoRefreshEnabled: res.settings.autoRefreshEnabled
      })
      setSyncPassword('')
      setPasswordEditMode(false)
      setStatus('Einstellungen gespeichert.')
      showSuccessToast('Einstellungen gespeichert.')
    } catch (e) {
      console.error(e)
      setStatus('Einstellungen konnten nicht gespeichert werden.')
      showErrorToast('Einstellungen konnten nicht gespeichert werden.')
    }
  }

  const discardChanges = React.useCallback((): void => {
    if (!loadedSettings) return
    setSyncUsername(loadedSettings.username)
    setSavePassword(loadedSettings.hasSavedPassword)
    setAutoRefreshEnabled(loadedSettings.autoRefreshEnabled)
    setSyncPassword('')
    setVerifiedCredKey('')
    setPasswordEditMode(false)
    showInfoToast('Änderungen verworfen.')
  }, [loadedSettings, showInfoToast])

  const settingsDirty = React.useMemo(() => {
    if (!loadedSettings) return false
    if (syncUsername !== loadedSettings.username) return true
    if (savePassword !== loadedSettings.hasSavedPassword) return true
    if (autoRefreshEnabled !== loadedSettings.autoRefreshEnabled) return true
    if (syncPassword.length > 0) return true
    return false
  }, [loadedSettings, syncUsername, savePassword, autoRefreshEnabled, syncPassword])

  const savePasswordDisabledBecauseNotVerified = !hasSavedPassword && !credentialsVerified
  const savePasswordCheckboxDisabled = !canEncrypt || savePasswordDisabledBecauseNotVerified
  const usernameUnsavedChange = loadedSettings !== null && syncUsername !== loadedSettings.username

  const lastAutoUpdateText = React.useMemo(() => {
    if (!lastAutoUpdateAt) return ''
    return lastAutoUpdateAt.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  }, [lastAutoUpdateAt])

  const exportJson = async (): Promise<void> => {
    if (events.length === 0) {
      setStatus('Keine Termine zum Exportieren.')
      return
    }

    const suggestedName = `trainex-events-${formatStamp(new Date())}.json`
    const content = JSON.stringify(events, null, 2)
    const res = await window.api.exportFile({ format: 'json', suggestedName, content })
    if (res.ok) setStatus(`Exportiert: ${res.path}`)
  }

  const exportCsv = async (): Promise<void> => {
    if (events.length === 0) {
      setStatus('Keine Termine zum Exportieren.')
      return
    }

    const suggestedName = `trainex-events-${formatStamp(new Date())}.csv`
    const content = eventsToCsv(events)
    const res = await window.api.exportFile({ format: 'csv', suggestedName, content })
    if (res.ok) setStatus(`Exportiert: ${res.path}`)
  }

  const buckets = React.useMemo<DayBucket[]>(() => {
    const map = new Map<string, TrainexEvent[]>()
    for (const ev of events) {
      const key = dayKeyFromIso(ev.start)
      const list = map.get(key)
      if (list) list.push(ev)
      else map.set(key, [ev])
    }

    const keys = Array.from(map.keys()).sort()
    return keys.map((key) => {
      const list = map.get(key) ?? []
      return {
        key,
        date: dateFromDayKey(key),
        events: list
      }
    })
  }, [events])

  const selectedBucket = React.useMemo(() => {
    if (!selectedDayKey) return null
    return buckets.find((b) => b.key === selectedDayKey) ?? null
  }, [buckets, selectedDayKey])

  const canNavigate = selectedDayKey !== null
  const goRelativeDay = (delta: number): void => {
    if (!selectedDayKey) return
    setSelectedDayKey(dayKeyFromDate(addDays(dateFromDayKey(selectedDayKey), delta)))
  }

  const showTraiNexNote = React.useMemo(() => {
    if (!selectedBucket) return false
    return selectedBucket.events.some((ev) => hasTrainexCheckNote(ev.description))
  }, [selectedBucket])

  const todayKey = React.useMemo(() => {
    return dayKeyFromDate(new Date(nowMs))
  }, [nowMs])

  const timeline = React.useMemo(() => {
    if (!selectedBucket || selectedBucket.events.length === 0) {
      return {
        currentEventId: null as string | null,
        nextEventId: null as string | null,
        currentPillText: '' as string,
        nextPillText: '' as string
      }
    }

    let current: TrainexEvent | null = null
    let next: TrainexEvent | null = null
    let nextStartMs = Number.POSITIVE_INFINITY

    for (const ev of selectedBucket.events) {
      if (ev.cancelled) continue
      const startMs = new Date(ev.start).getTime()
      const endMs = new Date(ev.end).getTime()
      if (startMs <= nowMs && nowMs < endMs) {
        current = ev
      } else if (startMs > nowMs && startMs < nextStartMs) {
        next = ev
        nextStartMs = startMs
      }
    }

    const currentPillText = current
      ? (() => {
          const kind = kindLabelFromEvent(current)
          const endMs = new Date(current.end).getTime()
          const rel = formatRelativeInGerman(endMs - nowMs)
          return rel === 'jetzt' ? `${kind.noun} endet jetzt` : `${kind.noun} endet ${rel}`
        })()
      : ''

    const nextPillText = next
      ? (() => {
          const kind = kindLabelFromEvent(next)
          const rel = formatRelativeInGerman(new Date(next.start).getTime() - nowMs)
          return rel === 'jetzt' ? `${kind.nextPrefix} startet jetzt` : `${kind.nextPrefix} ${rel}`
        })()
      : ''

    return {
      currentEventId: current?.id ?? null,
      nextEventId: next?.id ?? null,
      currentPillText,
      nextPillText
    }
  }, [selectedBucket, nowMs])

  return (
    <div className="app-shell">
      {toast && (
        <div
          className={
            toastVisible ? `toast toast--show toast--${toast.kind}` : `toast toast--${toast.kind}`
          }
          role="alert"
        >
          {toast.message}
        </div>
      )}
      <header className="topbar">
        <div className="topbar__title">
          <div className="topbar__h1">TraiNex Desktop</div>
          <div className="topbar__sub">Dein Stundenplan aus TraiNex</div>
        </div>

        <div className="topbar__actions">
          <button className="btn btn--ghost" onClick={openFile} disabled={syncBusy}>
            ICS importieren
          </button>
          <button
            className={activeView === 'settings' ? 'btn' : 'btn btn--ghost'}
            onClick={() => {
              if (activeView === 'settings' && settingsDirty) {
                showInfoToast('Bitte erst speichern oder Änderungen verwerfen.')
                return
              }
              setActiveView(activeView === 'settings' ? 'planner' : 'settings')
            }}
          >
            {activeView === 'settings' ? 'Startseite' : 'Einstellungen'}
          </button>
          <div className="status" title={statusDisplay}>
            {statusDisplay}
          </div>
        </div>
      </header>

      {activeView === 'settings' ? (
        <main className="settings">
          <section className="settings__panel">
            <div className="settings__title">Einstellungen</div>
            <div className="settings__subtitle">
              Melde dich an, um deinen Stundenplan direkt aus TraiNex zu laden.
            </div>

            <div className="settings__section">
              <div className="settings__sectionTitle">Login & Sync</div>
              <div className="settings__grid">
                <input
                  className="input"
                  type="text"
                  value={syncUsername}
                  onChange={(e) => {
                    setSyncUsername(e.target.value)
                    setSavePassword(false)
                    setAutoRefreshEnabled(false)
                    setVerifiedCredKey('')
                    setPasswordEditMode(false)
                  }}
                  placeholder="TraiNex Login"
                  autoComplete="username"
                />
                <input
                  className="input"
                  type="password"
                  value={passwordFieldValue}
                  onKeyDown={(e) => {
                    if (!passwordMaskedPlaceholder) return

                    if (e.key === 'Backspace' || e.key === 'Delete') {
                      e.preventDefault()
                      setPasswordEditMode(true)
                      setSyncPassword('')
                      setSavePassword(false)
                      setAutoRefreshEnabled(false)
                      setVerifiedCredKey('')
                      return
                    }

                    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                      e.preventDefault()
                      setPasswordEditMode(true)
                      setSyncPassword(e.key)
                      setSavePassword(false)
                      setAutoRefreshEnabled(false)
                      setVerifiedCredKey('')
                    }
                  }}
                  onPaste={(e) => {
                    if (!passwordMaskedPlaceholder) return
                    e.preventDefault()
                    const text = e.clipboardData.getData('text')
                    setPasswordEditMode(true)
                    setSyncPassword(text)
                    setSavePassword(false)
                    setAutoRefreshEnabled(false)
                    setVerifiedCredKey('')
                  }}
                  onChange={(e) => {
                    const nextValue = e.target.value
                    if (passwordMaskedPlaceholder) {
                      setPasswordEditMode(true)
                      if (nextValue.startsWith(passwordMask)) {
                        setSyncPassword(nextValue.slice(passwordMask.length))
                      } else {
                        setSyncPassword(nextValue)
                      }
                    } else {
                      setSyncPassword(nextValue)
                    }
                    setSavePassword(false)
                    setAutoRefreshEnabled(false)
                    setVerifiedCredKey('')
                  }}
                  placeholder="TraiNex Passwort"
                  autoComplete="current-password"
                />

                {hasSavedPassword && usernameUnsavedChange && syncPassword.length === 0 && (
                  <div className="settings__hint settings__hint--warn">
                    Du hast den Login geändert – bitte speichern oder Passwort neu eingeben.
                  </div>
                )}

                <label className="settings__checkbox">
                  <input
                    type="checkbox"
                    checked={savePassword}
                    onChange={(e) => setSavePassword(e.target.checked)}
                    disabled={savePasswordCheckboxDisabled}
                  />
                  Login-Daten verschlüsselt speichern (inkl. Passwort)
                  {savePasswordDisabledBecauseNotVerified &&
                    ' (erst nach erfolgreichem Laden aktivierbar)'}
                </label>

                <label className="settings__checkbox">
                  <input
                    type="checkbox"
                    checked={autoRefreshEnabled}
                    onChange={(e) => setAutoRefreshEnabled(e.target.checked)}
                    disabled={!savePassword && !hasSavedPassword}
                  />
                  Automatisch aktualisieren (alle 2 Stunden, 06–20 Uhr)
                </label>

                {autoRefreshEnabled && lastAutoUpdateAt && (
                  <div className="settings__hint">Letztes Auto-Update: {lastAutoUpdateText}</div>
                )}

                <button className="btn" onClick={syncNow} disabled={syncBusy}>
                  {syncBusy ? `Stundenplan wird geladen: ${status}` : 'Stundenplan laden'}
                </button>
                <div className="sync__hint">
                  Passwort wird nicht gespeichert – außer du aktivierst verschlüsseltes Speichern.
                </div>
                <div className="settings__row">
                  <button
                    className={settingsDirty ? 'btn btn--ghost btn--attention' : 'btn btn--ghost'}
                    onClick={saveSettings}
                    disabled={syncBusy}
                  >
                    Einstellungen speichern
                  </button>
                  <button
                    className="btn btn--ghost"
                    onClick={discardChanges}
                    disabled={syncBusy || !settingsDirty || loadedSettings === null}
                  >
                    Änderungen verwerfen
                  </button>
                </div>

                {settingsDirty && (
                  <div className="settings__hint settings__hint--dirty">
                    Ungespeicherte Änderungen – bitte speichern.
                  </div>
                )}

                {!canEncrypt && (
                  <div className="settings__hint">
                    Verschlüsseltes Speichern ist auf diesem System nicht verfügbar.
                  </div>
                )}
                {hasSavedPassword && (
                  <div className="settings__hint">
                    Ein Passwort ist bereits gespeichert. Du musst es nicht erneut eingeben.
                  </div>
                )}
              </div>
            </div>

            <div className="settings__section">
              <div className="settings__sectionTitle">Export</div>
              <div className="settings__row">
                <button
                  className="btn btn--ghost"
                  onClick={exportJson}
                  disabled={events.length === 0}
                >
                  Export JSON
                </button>
                <button
                  className="btn btn--ghost"
                  onClick={exportCsv}
                  disabled={events.length === 0}
                >
                  Export CSV
                </button>
              </div>
              <div className="settings__hint">Exportiert die aktuell geladenen Termine.</div>
            </div>

            <div className="settings__section">
              <div className="settings__sectionTitle">Datum</div>
              <div className="settings__grid">
                <div className="sync__row">
                  <input
                    className="input input--small"
                    type="number"
                    value={syncDay}
                    onChange={(e) => setSyncDay(Number(e.target.value))}
                    min={1}
                    max={31}
                    aria-label="Tag"
                  />
                  <input
                    className="input input--small"
                    type="number"
                    value={syncMonth}
                    onChange={(e) => setSyncMonth(Number(e.target.value))}
                    min={1}
                    max={12}
                    aria-label="Monat"
                  />
                  <input
                    className="input input--small"
                    type="number"
                    value={syncYear}
                    onChange={(e) => setSyncYear(Number(e.target.value))}
                    min={2000}
                    max={2100}
                    aria-label="Jahr"
                  />
                </div>
                <div className="settings__hint">
                  Dieses Datum wird für das Laden aus TraiNex verwendet.
                </div>
              </div>
            </div>

            <div className="settings__section">
              <div className="settings__sectionTitle">Lokale Daten</div>
              <div className="settings__row">
                <button className="btn btn--ghost" onClick={showLog}>
                  Log anzeigen
                </button>
                <button className="btn btn--ghost" onClick={clearCache} disabled={syncBusy}>
                  Stundenplan und Log löschen
                </button>
                <button className="btn btn--ghost" onClick={clearAllData}>
                  Alle lokalen Daten löschen
                </button>
              </div>
              <div className="settings__hint">
                „Alle lokalen Daten löschen“ entfernt auch die gespeicherte Anmeldung und alle
                Einstellungen. Exportierte Dateien bleiben erhalten.
              </div>
              <label className="settings__checkbox">
                <input
                  type="checkbox"
                  checked={troubleshooting}
                  onChange={(e) => void changeTroubleshooting(e.target.checked)}
                />
                Fehlersuche: den geladenen Kalender zusätzlich neben dem Log ablegen
              </label>
            </div>

            <div className="settings__section">
              <div className="settings__sectionTitle">Info</div>
              <div className="settings__hint">
                Kontakt: <b>l.preusker@stud.phwt.de</b>
              </div>
              <div className="settings__hint">© {new Date().getFullYear()}</div>
              <div className="settings__hint">
                Lizenz: <b>All Rights Reserved</b> (Details in <b>LICENSE</b>).
              </div>
            </div>
          </section>
        </main>
      ) : (
        <main className="planner">
          <aside className="sidebar">
            <div className="sidebar__header">Stundenplan</div>
            <div className="sync">
              {!hasLoadedOnce && (
                <div className="sync__hint">
                  Tipp: Öffne <b>Einstellungen</b> und lade deinen Stundenplan direkt aus TraiNex.
                </div>
              )}

              {hasSavedPassword && (
                <button
                  className="btn"
                  onClick={syncSavedNow}
                  disabled={syncBusy || reloadCoolingDown}
                >
                  {syncBusy
                    ? 'Wird aktualisiert…'
                    : reloadCoolingDown
                      ? `Stundenplan neu laden (in ${reloadRemainingMin} min)`
                      : 'Stundenplan neu laden'}
                </button>
              )}

              {!hasSavedPassword && lastLoadSource === 'cache' && (
                <button className="btn" onClick={() => setActiveView('settings')}>
                  Stundenplan vom Server laden
                </button>
              )}

              {!hasLoadedOnce && (
                <button className="btn" onClick={() => setActiveView('settings')}>
                  Zu den Einstellungen
                </button>
              )}
            </div>

            <div className="sidebar__header">Tage</div>
            {buckets.length === 0 ? (
              <div className="empty">Lade deinen Stundenplan, um Termine zu sehen.</div>
            ) : (
              <div className="day-list" role="list">
                {buckets.map((b) => {
                  const active = b.key === selectedDayKey
                  const isToday = b.key === todayKey
                  return (
                    <button
                      key={b.key}
                      type="button"
                      className={active ? 'day-item day-item--active' : 'day-item'}
                      onClick={() => setSelectedDayKey(b.key)}
                    >
                      <div className="day-item__row">
                        <div className="day-item__label">{formatDayLabel(b.date)}</div>
                        {isToday && <span className="pill pill--tiny">Heute</span>}
                      </div>
                      <div className="day-item__meta">{formatTermineCount(b.events.length)}</div>
                    </button>
                  )
                })}
              </div>
            )}
          </aside>

          <section className="agenda">
            <div className="agenda__header">
              <div className="agenda__titleWrap">
                <div className="agenda__title">
                  {selectedDayKey ? formatDayLabel(dateFromDayKey(selectedDayKey)) : 'Agenda'}
                </div>
                {timeline.currentEventId && (
                  <div className="agenda__hint">
                    <span className="pill pill--live">{timeline.currentPillText}</span>
                  </div>
                )}
                {!timeline.currentEventId && timeline.nextEventId && (
                  <div className="agenda__hint">
                    <span className="pill pill--next">{timeline.nextPillText}</span>
                  </div>
                )}
                {showTraiNexNote && (
                  <div className="agenda__hint">Aktuelle Termine immer in TraiNex prüfen.</div>
                )}
              </div>

              <div className="agenda__nav">
                <button
                  className="btn btn--ghost"
                  onClick={() => goRelativeDay(-1)}
                  disabled={!canNavigate}
                >
                  ←
                </button>
                <button
                  className="btn btn--ghost"
                  onClick={() => goRelativeDay(1)}
                  disabled={!canNavigate}
                >
                  →
                </button>
              </div>
            </div>

            {syncProblem && (
              <div className="notice" role="status">
                <div>
                  <b>Der Stundenplan ist nicht auf dem neuesten Stand.</b> {syncProblem.error}
                  {savedAt !== null &&
                    ` Du siehst den Stand von ${formatSavedAt(savedAt, new Date(nowMs))}.`}
                  {autoRefreshEnabled &&
                    syncProblem.reason !== 'login' &&
                    ' Die App versucht es von selbst noch einmal.'}
                </div>
                {syncProblem.reason === 'login' ? (
                  <button className="btn" onClick={() => setActiveView('settings')}>
                    Zur Anmeldung
                  </button>
                ) : (
                  <button className="btn" onClick={syncSavedNow} disabled={syncBusy}>
                    Erneut versuchen
                  </button>
                )}
              </div>
            )}

            {selectedBucket && selectedBucket.events.length > 0 ? (
              <div className="event-list" role="list">
                {selectedBucket.events.map((ev) => (
                  <div
                    key={ev.id}
                    className={
                      ev.id === timeline.currentEventId
                        ? 'event-card event-card--current'
                        : ev.id === timeline.nextEventId
                          ? 'event-card event-card--next'
                          : ev.cancelled
                            ? 'event-card event-card--cancelled'
                            : 'event-card'
                    }
                    role="listitem"
                  >
                    <div className="event-card__time">
                      {formatTime(ev.start)}–{formatTime(ev.end)}
                    </div>
                    <div className="event-card__body">
                      {(() => {
                        const parsed = parseTrainexSummary(ev.summary)
                        const prof = extractProfessor(ev.description)
                        const title = prof ? `${parsed.subject} — ${prof}` : parsed.subject
                        return (
                          <>
                            {ev.cancelled && <span className="pill pill--tiny">Abgesagt</span>}
                            <div className="event-card__title">{title}</div>
                            {parsed.room && (
                              <div className="event-card__location">{parsed.room}</div>
                            )}
                          </>
                        )
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">Keine Termine für diesen Tag.</div>
            )}
          </section>
        </main>
      )}
    </div>
  )
}

export default App
