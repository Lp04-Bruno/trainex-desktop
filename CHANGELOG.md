# Changelog

All notable changes to this project will be documented in this file.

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

## [0.1.3] - 2026-01-06

### Added

- Optional smaller Windows installer variant that uses Microsoft Edge (Playwright `msedge`) instead of bundling Playwright Chromium
- New script: `npm run build:win:edge` (builds the Edge-only installer)

### Changed

- Packaged app now uses bundled Playwright browsers only if `resources/playwright-browsers` exists; otherwise Playwright falls back to system browsers

## [0.1.4] - 2026-01-06

### Added

- Planner: highlight current/next event in the agenda
- Planner: "Heute" badge in the day list
- Agenda header hint pill with formatted relative time (minutes/hours/days)
- Day list scrollbar styling aligned with the dark UI

### Fixed

- Windows/Linux: hide the default application menu bar (File/Edit/View)

## [Unreleased]

### Fixed

- Planner: the day arrows no longer get stuck on days without events
- Sync log: TraiNex session tokens are now masked

### Docs

- README: mention the optional encrypted password storage
