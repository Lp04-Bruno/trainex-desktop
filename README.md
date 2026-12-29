# TraiNex Desktop

TraiNex Desktop zeigt deinen Stundenplan als übersichtlichen Planer – direkt auf deinem PC.

Version: 0.1.4 (siehe [CHANGELOG.md](CHANGELOG.md)).

## So benutzt du die App

1. App starten
2. Auf **Bei TraiNex anmelden** klicken (später: oben rechts **Einstellungen**)
3. TraiNex‑Login + Passwort eingeben
4. **Stundenplan laden** klicken
5. **Zum Plan** wechseln: links steht der Tag, rechts seine Woche. Ein Klick auf einen Tag oder Termin öffnet ihn links, oben blätterst du durch die Wochen

Tasten im Plan: **←** und **→** blättern, **T** springt zu heute, **R** lädt neu.

Der Knopf **Stand** oben rechts zeigt, wie alt der Stundenplan ist, und lädt ihn neu. Ist er rot, nennt ein Klick den Grund. Mit eingeschalteter automatischer Aktualisierung lädt die App beim Start von selbst neu, wenn der Plan älter als zwei Stunden ist.

Nach jedem Laden vergleicht die App den neuen Plan mit dem alten. Geänderte Räume und Zeiten, Absagen und neue Termine stehen am Termin, bis er vorbei ist. Was die nächsten 7 Tage betrifft, meldet zusätzlich Windows; das lässt sich in den **Einstellungen** ausschalten.

### Wenn du schon eine ICS-Datei hast

Du kannst auch eine Datei importieren:

- Auf der leeren Startseite oder in den **Einstellungen** auf **ICS importieren** klicken und deine `.ics` auswählen

### Export & Cache

In **Einstellungen** findest du:

- **Export JSON** / **Export CSV** (exportiert die aktuell geladenen Termine)
- **Stundenplan und Log löschen** (die Anmeldung bleibt gespeichert)
- **Alle lokalen Daten löschen** (auch Anmeldung und Einstellungen)

## Datenschutz

- Die App nutzt dein TraiNex‑Konto nur zum Laden des Stundenplans.
- Das Passwort wird standardmäßig nicht gespeichert. Wenn du es in den **Einstellungen** aktivierst, speichert die App deine Login-Daten lokal; das Passwort wird dabei über das Betriebssystem verschlüsselt.
- Es gibt keinen Server der App – alles läuft lokal.

Details: [PRIVACY.md](PRIVACY.md)

## Entwicklung

```bash
npm install
npm run dev
```

Qualität:

```bash
npm run lint
npm run typecheck
npm test
npm run test:app
```

Mit eigenem Login ausprobieren, ohne die installierte App zu berühren (leeres Testprofil):

```bash
npm run start:test
```

## Build

`npm run build:win` erstellt den Windows-Installer im Ordner `dist`. Ein zusätzlicher Browser ist nicht nötig, weder beim Bauen noch bei den Nutzern.
