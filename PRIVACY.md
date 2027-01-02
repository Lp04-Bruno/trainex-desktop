# Privacy

TraiNex Desktop is built to work locally on your computer.
It does not run a separate app server and it does not upload your schedule to a central database.

## What the app does

- It can import an `.ics` file you already have.
- It can optionally log in to TraiNex and download your schedule.

## Credentials (TraiNex login)

- You enter your TraiNex credentials yourself.
- The password is **not stored by default**. After a login the app only keeps it encrypted in memory until it is closed, so that you can still choose to stay logged in.
- If you choose **“Angemeldet bleiben”**, the app stores your username and your password on this PC once TraiNex has accepted them. The password is encrypted with the operating system’s protection.
- **“Abmelden”** in Settings deletes the stored password at any time.

## Data stored on disk

Depending on how you use the app, it may store:

- A local cache of the last loaded schedule, what has changed in it since the ones before, and lessons of the last six months.
- The calendars you import, until you remove them in Settings.
- The tasks you note for your subjects, if you switch them on in Settings. Those you have ticked are removed after about 30 days.
- Export files you create (JSON/CSV) in a folder you choose.
- A diagnostic log to help with troubleshooting the login and the refresh, at most about 1 MB. Session tokens are masked.
- A copy of the last schedule next to the log, only while “Fehlersuche” is switched on in Settings.
- Your Settings (e.g. username, design, your own names and colors for subjects).

“Alle lokalen Daten löschen” in Settings removes everything above except your export files.

Uninstalling the app does not delete this data, so that it is still there after installing the app again. To get rid of it, use “Alle lokalen Daten löschen” before you uninstall.

## Auto refresh

While you stay logged in, the app refreshes your schedule automatically: at the start if it is older than 2 hours, and every 2 hours while it is running. If you do not want that, log out or do not choose “Angemeldet bleiben”. A password that TraiNex has rejected is not tried again automatically. Closing the window ends the app, unless you choose “Im Infobereich weiterlaufen”: it then keeps running and refreshing until you choose “Beenden” at its icon next to the clock.

## Updates

At the start, and every 12 hours while it keeps running, the app asks GitHub whether there is a newer version. GitHub then sees your IP address, as with any website you visit, but the app sends nothing about you or your schedule. A newer version is only downloaded and installed after you click “Installieren”.

## Data sharing

- The app does not send your schedule anywhere. Your username and password are only sent to the TraiNex of the PHWT (`trex.phwt.de`) when you log in or the schedule is refreshed.
- Changes of the next 7 days are shown as Windows notifications on this PC, and if you switch them on in Settings, also a reminder before every lesson and a look at the next day. They contain the subject, time and room. Each of them can be switched off in Settings.
- “Fehler melden” in Settings opens a GitHub form in your browser with the version of the app and of Windows filled in. Nothing is sent before you submit it there.
- There is no analytics/tracking built in.
