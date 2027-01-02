# Changelog

## [1.2.1] - 2027-01-02

### Geändert

- Updates sind schneller installiert, vor allem wenn der PC gerade viel zu tun hat
- Interne Pflege: Schrift und Werkzeuge, mit denen die App gebaut wird, sind auf dem neuesten Stand. An der Bedienung ändert sich nichts

### Behoben

- Beim Installieren und Aktualisieren zeigt der Balken jetzt den echten Fortschritt. Voll ist er erst, wenn die App zu sehen ist

## [1.2.0] - 2027-01-02

### Neu

- Bei den Terminen stehen jetzt auch die Lehrenden, am Tag und in der Woche
- Klausuren fallen sofort auf, und Zusätze wie „Labor“ stehen in einer eigenen Zeile
- Beim Blättern gleiten Tage, Wochen und Monate in die passende Richtung, und die Ansichten blenden ineinander über
- Hat sich beim Aktualisieren ein Termin geändert, leuchtet er kurz auf
- Während ein Update installiert wird, siehst du in einem kleinen Fenster, dass es vorangeht

### Geändert

- In der Woche ist der heutige Tag besser zu erkennen, und die Uhrzeit steht links am Rand
- Die Einstellungen sind übersichtlicher sortiert. Version, Updates und Lizenzen findest du jetzt unter „Über“

## [1.1.3] - 2026-12-31

### Behoben

- Bei den Terminen stehen jetzt die richtigen Lehrenden, auch wenn es zwei sind

## [1.1.2] - 2026-12-31

### Geändert

- Läuft die App nur noch im Infobereich, braucht sie rund 35 MB weniger Arbeitsspeicher
- Beim Öffnen siehst du wieder die Ansicht, die du zuletzt gewählt hattest
- Du kannst den Stundenplan jetzt alle 2 statt alle 5 Minuten selbst aktualisieren

### Behoben

- Schickt TraiNex einen fehlerhaften Stundenplan, bleibt der gespeicherte erhalten

## [1.1.1] - 2026-12-30

### Geändert

- Der Stundenplan ist nach dem Start noch etwas schneller da, vor allem wenn der PC gerade viel zu tun hat
- Der Installer ist kleiner, und die installierte App braucht rund 75 MB weniger Speicherplatz
- Die App startet nicht mehr, wenn jemand ihren Programmcode verändert hat
- Um die alte Version 0.1.4 kümmert sich die App nicht mehr. Hast du sie noch, deinstalliere sie in den Windows-Einstellungen

### Behoben

- Stürzt der PC beim Speichern ab, bleiben Stundenplan, Kalender und Einstellungen erhalten
- Beim Importieren und Exportieren konnte das Auswahlfenster hinter der App verschwinden

## [1.1.0] - 2026-12-30

### Neu

- Nach einem Update zeigt die App einmal, was sich seit deiner letzten Version geändert hat
- Beim Start ist sofort ein kleines Fenster zu sehen, bis dein Stundenplan bereit ist
- Suchst du nach Updates und hast schon die neueste Version, sagt dir das eine kurze Meldung

### Geändert

- Der Stundenplan ist nach dem Start schneller da
- Der Installer hat ein eigenes Fenster und kommt mit einem Klick aus. Neu installiert wird die App immer für dein Benutzerkonto, der Ordner lässt sich nicht mehr auswählen

## [1.0.1] - 2026-12-30

### Neu

- Neues App-Symbol
- In der Monatsansicht öffnet ein Doppelklick auf einen Tag oder ein Fach die passende Woche

### Geändert

- Der Stundenplan wird jetzt rund um die Uhr alle 2 Stunden aktualisiert, solange du angemeldet bleibst. Der Schalter dafür ist weggefallen
- Meldungen blenden sanft ein und aus, lassen sich schließen und bleiben stehen, solange die Maus darauf liegt
- Die Lizenzen werden in der App angezeigt statt in einer Textdatei

### Behoben

- Nach dem Umstieg von 0.1.4 konnte auf dem Desktop noch das alte Symbol zu sehen sein
- Ein Sonderzeichen im Lizenztext des Installers wurde falsch dargestellt

## [1.0.0] - 2026-12-30

Die App wurde komplett überarbeitet. Dein Stundenplan und deine Anmeldung aus Version 0.1.4 bleiben erhalten.

### Neu

- Wochen- und Monatsansicht neben dem ausgewählten Tag
- Änderungen im Stundenplan: Absagen, Verschiebungen, neue Termine und Raumwechsel stehen direkt am Termin
- Windows-Benachrichtigung bei Änderungen in den nächsten 7 Tagen
- Die App kann im Infobereich neben der Uhr weiterlaufen, wenn das Fenster geschlossen ist
- Importierte Kalenderdateien werden zusammen mit dem Stundenplan angezeigt und lassen sich einzeln ausblenden oder entfernen
- Vergangene Termine bleiben 6 Monate lang sichtbar
- Helles und dunkles Design, Farben für die einzelnen Fächer und Tastenkürzel
- Hinweis auf neue Versionen, die sich direkt in den Einstellungen installieren lassen
- Hinweis auf eine noch installierte alte Version, die sich in den Einstellungen entfernen lässt
- Alle lokalen Daten lassen sich in den Einstellungen löschen

### Geändert

- Neue Oberfläche mit Einrichtung in drei Schritten und übersichtlicheren Einstellungen
- Die App öffnet sich mit dem zuletzt geladenen Stundenplan am heutigen Tag und aktualisiert ihn danach
- Doppelstunden werden zusammengefasst, Pausen und verbleibende Zeit angezeigt
- Zum Laden des Stundenplans wird kein zusätzlicher Browser mehr benötigt, deshalb gibt es nur noch einen Installer
- Ein von TraiNex abgelehntes Passwort wird nicht noch einmal automatisch verwendet

### Behoben

- Beim Blättern bleibt man an Tagen ohne Termine nicht mehr hängen
- Sitzungsdaten von TraiNex werden im Log unkenntlich gemacht

## [0.1.4] - 2026-01-06

### Added

- Planner: highlight current/next event in the agenda
- Planner: "Heute" badge in the day list
- Agenda header hint pill with formatted relative time (minutes/hours/days)
- Day list scrollbar styling aligned with the dark UI

### Fixed

- Windows/Linux: hide the default application menu bar (File/Edit/View)

## [0.1.3] - 2026-01-06

### Added

- Optional smaller Windows installer variant that uses Microsoft Edge (Playwright `msedge`) instead of bundling Playwright Chromium
- New script: `npm run build:win:edge` (builds the Edge-only installer)

### Changed

- Packaged app now uses bundled Playwright browsers only if `resources/playwright-browsers` exists; otherwise Playwright falls back to system browsers

## [0.1.2] - 2026-01-06

### Added

- Source-available "All Rights Reserved" license and in-app license info block

### Changed

- Consistent app branding as "TraiNex Desktop" (window title, installer metadata)
- Windows installer now uses an NSIS wizard and allows choosing the installation directory
- Windows installer improvements: custom setup filename, license acceptance page, optional desktop shortcut, and per-user vs. all-users install option
- Agenda cards: clearer title layout and more prominent room display
- Status text after reload shows "vor X min aktualisiert"

### Fixed

- Prevented topbar actions ("ICS importieren" / "Letzte laden") during server sync

## [0.1.1] - 2026-01-06

### Added

- Settings screen as the main workflow (login, sync, export, cache)
- Optional encrypted credential storage (username + password) using OS encryption (Electron `safeStorage`)
- Manual "Stundenplan neu laden" button on the planner with a 5-minute cooldown
- Automatic refresh while the app is open (every 2 hours, 06-20 Europe/Berlin)
- Toast notifications (success/error/info) with subtle slide-in animation
- Date section for selecting the TraiNex download date; auto-updates on day change

### Changed

- Improved sync progress/status text in UI
- Sidebar behavior: onboarding hint hides after first successful load; cache-only state offers a clear path to fetch from server

### Fixed

- Correct singular/plural for "Termin" vs "Termine"
- Prevent unintended extra reloads by only starting cooldown after a successful update

### Docs

- Updated `PRIVACY.md` and `SECURITY.md` to reflect current behavior and contact information

## [0.1.0] - 2026-01-06

### Added

- Planner-style UI (day list + agenda view)
- Open local TraiNex `.ics` exports
- Local cache (load last / clear)
- Export events as JSON/CSV
- Auto-Sync (logs in to TraiNex and downloads the iCal/ICS export)
- Persistent sync log file under the app userData folder

### Fixed

- Robust ICS text decoding (UTF-8 vs Windows-1252; UTF-16 BOM handling)
- Windows Chromium cache permission issues by using an app-local cache directory

### Notes

- Auto-Sync uses a bundled Chromium (Playwright) so end users do not need to install a browser.
