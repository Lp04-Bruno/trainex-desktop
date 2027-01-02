import { app, nativeTheme } from 'electron'
import fs from 'fs'
import { join } from 'path'
import changelog from '../../CHANGELOG.md?raw'
import { CalendarStore } from './plan/CalendarStore'
import { PlanService } from './plan/PlanService'
import { PlanStore } from './plan/PlanStore'
import { Reminders } from './plan/Reminders'
import { ScheduleService } from './plan/ScheduleService'
import { TaskStore } from './plan/TaskStore'
import { TrainexClient } from './plan/TrainexClient'
import { answerRequests } from './requests'
import { AccountService } from './settings/AccountService'
import { SettingsService } from './settings/SettingsService'
import { SettingsStore } from './settings/SettingsStore'
import { SyncLog } from './SyncLog'
import { UpdateService } from './updates/UpdateService'
import { Glance } from './window/Glance'
import { MainWindow } from './window/MainWindow'
import { Notices } from './window/Notices'
import { TrayIcon } from './window/TrayIcon'

const userData = app.getPath('userData')

const chromiumCacheDir = join(userData, 'chromium-cache')
fs.mkdirSync(chromiumCacheDir, { recursive: true })
app.commandLine.appendSwitch('disk-cache-dir', chromiumCacheDir)
// The page with the plan loads before its window shows. As a page in the background it would hardly get
// any time on a busy PC
app.commandLine.appendSwitch('disable-renderer-backgrounding')

app.setAppUserModelId(app.isPackaged ? 'com.lpreusker.trainexdesktop' : process.execPath)

// Even with the spell checker off, Electron gets dictionaries from Google for languages Windows lacks
app.on('session-created', (created) => created.setSpellCheckerLanguages([]))

if (app.requestSingleInstanceLock()) app.whenReady().then(start)
else app.quit()

function start(): void {
  const cacheDir = join(userData, 'cache')
  const log = new SyncLog(join(userData, 'logs'))
  const planStore = new PlanStore(cacheDir)
  const calendars = new CalendarStore(cacheDir)
  const tasks = new TaskStore(userData)
  const client = new TrainexClient(
    log.write,
    app.isPackaged ? undefined : process.env.TRAINEX_BASE_URL
  )

  const settings = new SettingsService(new SettingsStore(userData, app.getVersion()))
  const schedule = new ScheduleService(planStore, calendars, settings)
  const account = new AccountService(settings)
  const plan = new PlanService(planStore, client, account, settings, log)
  const updates = new UpdateService(app.getVersion(), changelog, settings, log)

  const tray = new TrayIcon(settings, account, plan, planStore)
  const window = new MainWindow(settings, () => tray.isShown)
  const glance = new Glance()
  const notices = new Notices(settings)
  const reminders = new Reminders(settings, schedule)

  const applyTheme = (): void => {
    nativeTheme.themeSource = settings.current.theme
  }
  settings.on('changed', applyTheme)

  plan.on('refreshing', (running) => window.send('refreshing', running))
  plan.on('status', (text) => window.send('syncStatus', text))
  plan.on('refreshed', () => window.send('schedule', schedule.current))
  plan.on('problem', (problem) => window.send('syncProblem', problem))
  plan.on('news', (events) => notices.showNews(events))
  reminders.on('due', (reminder) => notices.showReminder(reminder))
  updates.on('changed', (state) => window.send('update', state))
  account.on('rejected', () => {
    if (!window.isVisible) notices.showRejected()
  })

  tray.on('glance', (icon) => {
    if (account.isRejected) window.bringToFront()
    else glance.toggle(icon)
  })
  tray.on('open', () => {
    window.bringToFront()
    glance.close()
  })
  tray.on('refresh', () => {
    if (window.current) window.send('reload')
    else void plan.refresh()
  })
  notices.on('click', (dayKey) => window.bringToFront(dayKey))
  app.on('second-instance', () => window.bringToFront())
  window.once('ready', () => {
    plan.startRefreshing()
    updates.startChecking()
    reminders.start()
    window.on('ready', () => void plan.refreshIfDue())
  })

  answerRequests({
    window,
    glance,
    settings,
    account,
    plan,
    calendars,
    schedule,
    tasks,
    updates,
    log
  })

  applyTheme()
  if (!settings.current.troubleshooting) log.deletePlan()
  window.open()
  tray.showOrRemove()
}
