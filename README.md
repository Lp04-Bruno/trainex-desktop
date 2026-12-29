# TraiNex Desktop

TraiNex Desktop zeigt deinen Stundenplan als übersichtlichen Planer – direkt auf deinem PC.

Version: 0.1.4 (siehe [CHANGELOG.md](CHANGELOG.md)).

## So benutzt du die App

1. App starten
2. Benutzername und Passwort von TraiNex eingeben und auf **Anmelden** klicken, die App lädt den Stundenplan
3. Auf Wunsch **Angemeldet bleiben** und **Über Änderungen informieren** einschalten (später: oben rechts **Einstellungen**)
4. Auf **Zum Stundenplan** klicken: links steht der Tag, rechts seine Woche. Ein Klick auf einen Tag oder Termin öffnet ihn links, oben blätterst du durch die Wochen

Tasten im Plan: **←** und **→** blättern, **T** springt zu heute, **R** lädt neu.

Der Knopf **Stand** oben rechts zeigt, wie alt der Stundenplan ist, und lädt ihn neu. Ist er rot, nennt ein Klick den Grund. Mit eingeschalteter automatischer Aktualisierung lädt die App beim Start von selbst neu, wenn der Plan älter als zwei Stunden ist.

Nach jedem Laden vergleicht die App den neuen Plan mit dem alten. Geänderte Räume und Zeiten, Absagen und neue Termine stehen am Termin, bis er vorbei ist. Was die nächsten 7 Tage betrifft, meldet zusätzlich Windows; das lässt sich in den **Einstellungen** ausschalten.

Beim Schließen des Fensters endet die App. Sollen Änderungen auch danach gemeldet werden, schalte in den **Einstellungen** unter **Allgemein** ein, dass sie **im Infobereich weiterläuft**. Das Symbol neben der Uhr öffnet das Fenster wieder, mit der rechten Maustaste kannst du dort aktualisieren und die App beenden.

### Wenn du schon eine ICS-Datei hast

Du kannst auch eine Datei importieren:

- Beim ersten Start auf **Nur eine Kalenderdatei öffnen** klicken, später in den **Einstellungen** unter **Kalenderdateien** auf **ICS importieren**, und deine `.ics` auswählen

### Export & Cache

In den **Einstellungen** findest du:

- unter **Kalenderdateien** den Export als JSON oder CSV (die aktuell geladenen Termine)
- unter **Lokale Daten** das Löschen von Stundenplan und Log (die Anmeldung bleibt gespeichert) oder von allen lokalen Daten (auch Anmeldung und Einstellungen)

## Datenschutz

- Die App nutzt dein TraiNex‑Konto nur zum Laden des Stundenplans.
- Das Passwort wird standardmäßig nicht gespeichert. Mit **Angemeldet bleiben** speichert die App deine Login-Daten lokal; das Passwort wird dabei über das Betriebssystem verschlüsselt. **Abmelden** löscht es wieder.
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

Mit `npm run start:test -- --pages` speichert das Testprofil zusätzlich, wie die Seiten von TraiNex aufgebaut sind: nur Tags und Feldnamen, keine Texte, Werte oder Token.

## Build

`npm run build:win` erstellt den Windows-Installer im Ordner `dist`. Ein zusätzlicher Browser ist nicht nötig, weder beim Bauen noch bei den Nutzern.
