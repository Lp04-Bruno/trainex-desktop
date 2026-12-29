import { createServer, type IncomingMessage } from 'http'
import type { AddressInfo } from 'net'

/** How the stand-in behaves; tests change it between requests. */
export type ServerMode = {
  maintenance: boolean
  /** Every password is refused, as after a change on the TraiNex side */
  passwordChanged: boolean
  /** What the export delivers */
  calendar: string
  /** The export answers once this is done */
  delay: Promise<void>
}

export type TrainexServer = {
  url: string
  mode: ServerMode
  requests: string[]
  close: () => Promise<void>
}

export const LOGIN = { username: 'test.nutzer', password: 'Geheim"\'\\<b>&äß' }

// Built like the public login page of TraiNex. The table makes browsers put the fields next to the
// form instead of into it. The picture never arrives, since nothing may wait for it.
const loginPage = `<html><body>
  <script>function capLock(e) {}</script>
  <table>
    <tr><td><img src="images/banner.jpg"></td></tr>
    <div id="main-content">
    <form method="post" action="./start.cfm?eng=0" name="ll">
      <tr><td><input type="text" name="Login" placeholder="Login" required id="Login"></td></tr>
      <tr><td><input type="password" name="Passwort" onKeyPress="capLock(event)" placeholder="Passwort" required></td></tr>
      <tr><td><input type="hidden" name="Domaene" value="0"></td></tr>
      <tr><td><input type="SUBMIT" id="btnanm" name="einloggen" value="Anmelden"></td></tr>
    </form>
  </table></body></html>`

/** A stand-in for TraiNex: form login, session cookie and calendar export. */
export async function startTrainexServer(calendar: string): Promise<TrainexServer> {
  const mode: ServerMode = {
    maintenance: false,
    passwordChanged: false,
    calendar,
    delay: Promise.resolve()
  }
  const requests: string[] = []
  let session = 0
  let visited = false

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname.replace('/phwt-trainex/', '')
    requests.push(`${req.method} ${path}`)
    const html = (body: string, status = 200): void => {
      res.writeHead(status, { 'Content-Type': 'text/html;charset=UTF-8' }).end(body)
    }

    if (path.startsWith('images/') || path.startsWith('cfm/navigation/menu')) return

    if (mode.maintenance) return html('<h1>Service Temporarily Unavailable!</h1>', 503)

    if (req.method === 'POST' && path === 'start.cfm') {
      const form = new URLSearchParams(await readBody(req))
      const expected = {
        Login: LOGIN.username,
        Passwort: LOGIN.password,
        Domaene: '0',
        einloggen: 'Anmelden'
      }
      if (
        mode.passwordChanged ||
        Object.entries(expected).some(([name, value]) => form.get(name) !== value)
      ) {
        return html(loginPage)
      }
      session++
      visited = false
      res.setHeader('Set-Cookie', `CFID=${session}; Path=/; HttpOnly`)
      // A message box here would block a hidden window for good
      return html(`<script>
        alert('Willkommen')
        setTimeout(() => location.replace('cfm/navigation/student_layout.cfm'), 50)
      </script>`)
    }

    const loggedIn = session > 0 && (req.headers.cookie ?? '').includes(`CFID=${session}`)
    if (!loggedIn) return html(loginPage)

    if (path === 'cfm/einsatzplan/einsatzplan_listenansicht_kt.cfm') {
      visited = true
      return html(
        '<a href="einsatzplan_listenansicht_iCal.cfm?TokCF19=TOKENWERT&amp;ics=1">iCal</a>'
      )
    }
    if (path === 'cfm/einsatzplan/einsatzplan_listenansicht_iCal.cfm') {
      const now = new Date()
      const thisMonth =
        url.searchParams.get('umonat') === String(now.getMonth() + 1) &&
        url.searchParams.get('ujahr') === String(now.getFullYear()) &&
        url.searchParams.get('ics') === '1'
      if (!thisMonth || !visited) return html('<p>Keine Daten</p>')
      await mode.delay
      res.writeHead(200, { 'Content-Type': 'text/calendar;charset=utf-8' }).end(mode.calendar)
      return
    }
    html('<h1>Startseite</h1><iframe src="menu.cfm"></iframe>')
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/phwt-trainex/`,
    mode,
    requests,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
  }
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf-8')
}
