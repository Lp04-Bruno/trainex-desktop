<div align="center">

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dunkel.png">
  <img src="docs/banner-hell.png" alt="TraiNex Desktop: links der Tag mit laufendem Termin und Raumänderung, rechts die Woche">
</picture>
</p>

<a href="https://github.com/Lp04-Bruno/trainex-desktop/releases/latest/download/TraiNex-Desktop-Setup.exe"><img src="docs/download.svg" alt="Für Windows herunterladen" height="56"></a>

[![Version](https://img.shields.io/github/v/release/Lp04-Bruno/trainex-desktop?label=Version&color=0b5fa5)](https://github.com/Lp04-Bruno/trainex-desktop/releases/latest)
[![Downloads dieser Version](https://img.shields.io/github/downloads/Lp04-Bruno/trainex-desktop/latest/TraiNex-Desktop-Setup.exe?displayAssetName=false&label=Downloads%20dieser%20Version&color=0b5fa5)](https://github.com/Lp04-Bruno/trainex-desktop/releases/latest)
[![Tests](https://img.shields.io/github/actions/workflow/status/Lp04-Bruno/trainex-desktop/ci.yml?branch=develop&label=Tests)](https://github.com/Lp04-Bruno/trainex-desktop/actions/workflows/ci.yml)
![Windows 10 und 11](https://img.shields.io/badge/Windows-10%20und%2011-0b5fa5)

</div>

> [!IMPORTANT]
> **Die Anmeldung funktioniert nur mit dem TraiNex der PHWT.** Wenn du an einer anderen Hochschule bist, kannst du deinen Stundenplan als `.ics`-Datei importieren.
> Die App ist ein privates Projekt und kein offizielles Angebot der PHWT oder von TraiNex.

## Funktionen

<table>
<tr>
<td width="36%">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/tag-dunkel.png">
  <img src="docs/tag-hell.png" alt="Ein Tag mit laufendem Termin, Raumänderung und einem abgesagten Termin">
</picture>
</td>
<td>

Links siehst du den ausgewählten Tag, rechts die ganze Woche oder den Monat. Bei jedem Termin stehen Raum und Lehrende, Klausuren sind farbig hervorgehoben. Beim laufenden Termin wird die verbleibende Zeit angezeigt.

Fällt ein Termin aus, wird er verschoben oder ändert sich der Raum, steht das direkt dabei. Betrifft die Änderung die nächsten 7 Tage, bekommst du zusätzlich eine Windows-Benachrichtigung.

Wenn du angemeldet bleibst, wird dein Stundenplan automatisch aktualisiert. Auf Wunsch läuft die App im Hintergrund weiter, auch wenn du das Fenster schließt.

Der zuletzt geladene Stundenplan ist auch offline verfügbar.

</td>
</tr>
</table>

<img src="docs/monat.png" alt="Monatsansicht, zur Hälfte im hellen und zur Hälfte im dunklen Design">

<div align="center">

<sub>Monatsansicht im hellen und dunklen Design. Alle Termine auf den Bildern sind frei erfunden.</sub>

<br>

| Alle 2 Stunden | 7 Tage im Voraus | 6 Monate rückwirkend |
| :---: | :---: | :---: |
| wird der Stundenplan aktualisiert | wirst du über Änderungen benachrichtigt | kannst du vergangene Termine ansehen |

</div>

## Installation

1. [Installer herunterladen](https://github.com/Lp04-Bruno/trainex-desktop/releases/latest/download/TraiNex-Desktop-Setup.exe) und ausführen. Da er nicht signiert ist, zeigt Windows möglicherweise eine Warnung an. Klicke dann auf **Weitere Informationen** und anschließend auf **Trotzdem ausführen**.
2. Mit deinem TraiNex-Konto anmelden oder über **Nur eine Kalenderdatei öffnen** eine `.ics`-Datei auswählen.

Sobald es eine neue Version gibt, weist dich die App darauf hin. Installiert wird sie erst, wenn du zustimmst. Nach dem Update siehst du einmal, was sich geändert hat.

## Datenschutz

```mermaid
flowchart LR
  T["TraiNex der PHWT"] -- "Stundenplan" --> A["App auf deinem PC"]
  A -- "Anmeldedaten" --> T
  G["GitHub"] -- "Updates" --> A
```

Weitere Verbindungen baut die App nicht auf. Dein Passwort wird nur gespeichert, wenn du **Angemeldet bleiben** auswählst, und liegt dann verschlüsselt auf deinem PC. Mehr dazu findest du in der [Datenschutzerklärung](PRIVACY.md).

## Häufige Fragen

<details>
<summary><b>Ich nutze noch Version 0.1.4. Was muss ich tun?</b></summary>

<br>

Deinstalliere sie zuerst in den Windows-Einstellungen unter **Installierte Apps**. Danach lädst du den neuen Installer herunter und führst ihn aus. Dein Stundenplan und deine Anmeldung bleiben erhalten.

</details>

<details>
<summary><b>Kann ich Kalender importieren oder meinen Stundenplan exportieren?</b></summary>

<br>

Ja, beides findest du in den **Einstellungen** unter **Kalender**. Importierte `.ics`-Dateien werden zusammen mit deinem Stundenplan angezeigt und lassen sich einzeln ausblenden oder entfernen.

Exportieren kannst du alle angezeigten Termine als JSON oder CSV.

</details>

<details>
<summary><b>Bekomme ich auch Benachrichtigungen, wenn das Fenster geschlossen ist?</b></summary>

<br>

Ja, wenn du in den **Einstellungen** unter **Benachrichtigungen** die Option **Im Infobereich weiterlaufen** aktivierst. Ein Klick auf das Symbol neben der Uhr zeigt dir dann den laufenden Termin und die nächsten, ein Doppelklick öffnet die ganze App. Per Rechtsklick kannst du den Stundenplan aktualisieren oder die App beenden.

</details>

<details>
<summary><b>Welche Tastenkürzel gibt es?</b></summary>

<br>

| Taste | Funktion |
| :---: | --- |
| <kbd>←</kbd> <kbd>→</kbd> | Vor- und zurückblättern |
| <kbd>T</kbd> | Zum heutigen Tag springen |
| <kbd>R</kbd> | Stundenplan aktualisieren |

</details>

<details>
<summary><b>Wie entferne ich die App samt allen Daten?</b></summary>

<br>

Klicke in den **Einstellungen** unter **Daten** auf **Alle lokalen Daten löschen** und deinstalliere die App anschließend über Windows. Wenn du sie nur deinstallierst, bleiben dein Stundenplan und deine Anmeldung auf dem PC gespeichert.

</details>

<details>
<summary><b>Wie kann ich die App selbst bauen?</b></summary>

<br>

```bash
npm install
npm run dev
```

| Befehl | Funktion |
| --- | --- |
| `npm run lint` und `npm run typecheck` | Code prüfen |
| `npm test` | Unit-Tests ausführen |
| `npm run test:app` | App bauen und Oberfläche testen |
| `npm run start:test` | App mit eigenem Testprofil starten, unabhängig von der installierten Version |
| `npm run build:win` | Installer im Ordner `dist` erstellen |

Mit `npm run start:test -- --pages` wird zusätzlich der Aufbau der TraiNex-Seiten im Testprofil gespeichert. Erfasst werden nur Tags und Feldnamen, keine Texte, Werte oder Tokens.

Für ein Release genügt ein Tag wie `v1.0.0` auf `main`, der zur Version in `package.json` passt. GitHub baut und testet dann den Installer und veröffentlicht ihn unter **Releases**. Vorabversionen wie `v1.1.0-test.1` und Tags außerhalb von `main` bleiben Entwürfe.

Weitere Hinweise stehen in [CONTRIBUTING.md](CONTRIBUTING.md).

</details>

---

[Changelog](CHANGELOG.md) · [Datenschutz](PRIVACY.md) · [Sicherheitslücke melden](SECURITY.md) · [Fehler melden](https://github.com/Lp04-Bruno/trainex-desktop/issues/new/choose) · [Lizenz](LICENSE): Nutzung und Änderungen für den eigenen Gebrauch sind erlaubt, die Weitergabe nicht.
