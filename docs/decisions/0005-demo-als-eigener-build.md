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
- `src/data/repository.ts` ist die einzige Stelle, die zwischen beiden Ausführungen wählt. Neuer Server-Zugriff gehört dahinter, sonst landet er in der Demo.
- GitHub Pages kann keine Sicherheitskopfzeilen senden. Die Regeln stehen deshalb in der Seite selbst und verbieten jede Verbindung (`connect-src 'none'`). Bilder von anderen Seiten gehen in der Demo darum nicht, das Feld dafür fehlt.
- Die Adresse `/api/files/<Kennung>` kommt auch in der Demo vor: So steht ein Bild im Baum. Geladen wird sie dort nie.
- Veröffentlicht wird nur von Hand (`.github/workflows/demo.yml`).
- Ein Test prüft, dass der Demo-Build keine Server-Adressen enthält und keine Anfragen nach außen sendet.
