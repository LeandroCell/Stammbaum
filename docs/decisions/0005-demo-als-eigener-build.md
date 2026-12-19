# 0005: Die Demo ist ein eigener Build auf GitHub Pages

Status: Accepted · Datum: 2026-12-19

## Kontext
Die Demo ist öffentlich. Sie darf die private Datenbank unter keinen Umständen erreichen, soll aber dieselbe Oberfläche zeigen.

## Entscheidung
Die Oberfläche spricht nur mit einer Schnittstelle `TreeRepository`. Davon gibt es zwei Ausführungen: eine für den Server und eine im Arbeitsspeicher. Der Demo-Build enthält nur die zweite. Er liegt auf GitHub Pages, wo kein Server-Code laufen kann, und seine Sicherheitsregeln verbieten Verbindungen zu fremden Adressen.

## Alternativen
- **Demo-Konto in der echten App:** ein Fehler in der Rechteprüfung würde echte Daten preisgeben.
- **Zweites Vercel-Projekt:** möglich, bräuchte aber Disziplin bei den Zugangsdaten.

## Folgen
- Ein Test prüft, dass der Demo-Build keine Server-Adressen enthält und keine Anfragen nach außen sendet.
