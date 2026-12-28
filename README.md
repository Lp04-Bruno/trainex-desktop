# TraiNex Desktop

TraiNex Desktop zeigt deinen Stundenplan als übersichtlichen Planer – direkt auf deinem PC.

Version: 0.1.4 (siehe [CHANGELOG.md](CHANGELOG.md)).

## So benutzt du die App

1. App starten
2. Oben auf **Einstellungen** gehen
3. TraiNex‑Login + Passwort eingeben
4. **Stundenplan laden** klicken
5. Links einen Tag auswählen oder mit ←/→ wechseln

### Wenn du schon eine ICS-Datei hast

Du kannst auch eine Datei importieren:

- Oben auf **ICS importieren** klicken und deine `.ics` auswählen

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
