# Abnahme von V1

Geprüft am 2026-12-22 auf einem Windows-Rechner, mit erfundenen Daten und einer Wegwerf-Datenbank (PGlite). Grundlage ist [SPEC.md](../SPEC.md).

- **Test**: Ein automatischer Test belegt den Punkt, die Datei steht dabei.
- **Benutzt**: zusätzlich von Hand im Browser ausprobiert, in der App und in der gebauten Demo.
- **Online offen**: lässt sich erst nach dem Veröffentlichen prüfen (Aufgabe 6.6).

## Punkte der Spezifikation

| Punkt | Ergebnis | Beleg |
|---|---|---|
| A1 Zwei Zugänge, keine Registrierung | erfüllt; online offen: beide echten Zugänge anlegen | `server/session.test.ts`, benutzt |
| A2 Beide dürfen alles | erfüllt, es gibt keine Rollen | `e2e/tree.spec.ts` (zwei Browser), `server/snapshots.test.ts` |
| A3 Passwörter gehasht, selbst änderbar | erfüllt | `server/session.test.ts`, `server/password.test.ts`, `e2e/account.spec.ts` |
| A4 Sperre nach Fehlversuchen | erfüllt; online offen: Netzwerkadresse hinter Vercel | `server/passwordGuessing.test.ts` |
| A5 Zugang sperren, Abmelden auf dem Server | erfüllt | `server/session.test.ts`; benutzt: nach dem Abmelden antwortet `/api/tree` mit 401 |
| A6 Ohne Anmeldung keine Daten, keine Suchmaschinen | erfüllt; online offen: Kopfzeilen bei Vercel | `server/app.test.ts`, `server/files.test.ts`, `e2e/account.spec.ts` |
| B1 Änderungen bleiben, Speicherstatus | erfüllt | `e2e/tree.spec.ts`, `e2e/acceptance.spec.ts`, benutzt |
| B2 Kein stilles Überschreiben | erfüllt; offen: echte Gleichzeitigkeit, siehe unten | `e2e/tree.spec.ts`, `server/app.test.ts`, `src/data/conflicts.test.ts` |
| B3 Ausfall zeigt Fehler, nie Beispieldaten | erfüllt | `e2e/tree.spec.ts` |
| B4 Ältere Stände | erfüllt | `server/snapshots.test.ts`, `e2e/snapshots.spec.ts`; benutzt: Liste |
| B5 Import mit Vorschau und Rückfrage | erfüllt | `e2e/exchange.spec.ts` |
| B6 Prüfung auf dem Server | erfüllt | `server/tree.test.ts`, `src/domain/links.test.ts` |
| B7 Widersprüchliche Beziehungen abgelehnt | erfüllt | `src/domain/editTree.test.ts`, `server/tree.test.ts` |
| C1 Dateien getrennt und geschützt | erfüllt | `server/files.test.ts` |
| C2 Fotos verkleinert, ohne Standort | erfüllt; offen: Foto von einem echten iPhone | `e2e/files.spec.ts` |
| C3 PDF bis 4 MB, sonst Meldung | erfüllt; online offen: Größengrenze von Vercel | `server/files.test.ts`, `e2e/files.spec.ts` |
| C4 Aufräumen | erfüllt | `server/cleanup.test.ts` |
| D1 Klassisch und Rund | erfüllt | `src/layout/*.test.ts`, benutzt |
| D2 Suche | erfüllt | `src/domain/search.test.ts`; benutzt: Person ohne Verbindung gefunden |
| D3 Alle Personen | erfüllt | `e2e/people.spec.ts`, benutzt |
| D4 Info-Panel mit Sprung | erfüllt | `e2e/people.spec.ts`, benutzt |
| D5 Mehrere Partner | erfüllt | `src/domain/relatives.test.ts`; benutzt: Uwe Petersen in der Demo |
| D6 Partnerschaft entfernen lässt Eltern stehen | erfüllt | `src/domain/editTree.test.ts` |
| D7 GEDCOM hin und zurück | erfüllt | `src/data/gedcomExport.test.ts`, `e2e/exchange.spec.ts` |
| D8 Leerer Baum | erfüllt | `e2e/exchange.spec.ts` |
| E1 Schlicht, sechs Akzentfarben | erfüllt | `e2e/design.spec.ts`, `src/theme/contrast.test.ts`, benutzt |
| E2 Glas nur auf Bedienelementen | erfüllt | benutzt, Sichtprüfung |
| E3 Glas stufenlos, immer lesbar | erfüllt | `src/theme/useGlassStrength.test.ts`, `src/theme/contrast.test.ts`, `e2e/acceptance.spec.ts` (0 und 100 %) |
| E4 Lichtbrechung mit Ersatz, Systemeinstellungen | erfüllt | `e2e/design.spec.ts` |
| E5 Hell, dunkel, System | erfüllt | `src/theme/useAppearance.test.ts`, `e2e/design.spec.ts`, benutzt |
| E6 Ab 360 px bedienbar | erfüllt; offen: echtes Handy | `e2e/design.spec.ts`; benutzt bei 360 × 780 |
| E7 Tastatur, Screenreader, Kontrast | automatisch erfüllt; offen: Probe mit einem echten Screenreader | `e2e/design.spec.ts`, `e2e/acceptance.spec.ts` |
| F1 Demo ohne Login, vier Generationen | erfüllt mit sechs Generationen; online offen: noch nicht veröffentlicht | `src/data/demoFamily.test.ts`, benutzt |
| F2 Demo ohne Server und Zugangsdaten | erfüllt | `e2e/demo.spec.ts`; benutzt: nur Seite, Skript und Stil geladen |
| F3 Alles ausprobierbar, Neuladen setzt zurück | erfüllt | `e2e/demo.spec.ts`, benutzt |
| F4 Screenshots | erfüllt, acht Bilder in `docs/screenshots` | `server/screenshots.test.ts` |

## Erfolgskriterien

| Nr. | Ergebnis |
|---|---|
| 1 Anmelden, sonst 401 | lokal erfüllt, online offen |
| 2 Person mit Foto auf zweitem Gerät | lokal erfüllt (`e2e/acceptance.spec.ts`), online offen |
| 3 Keine Änderung geht unbemerkt verloren | erfüllt mit zwei Browsern; echte Gleichzeitigkeit offen |
| 4 Stand vor dem Import wiederherstellbar | erfüllt |
| 5 1.000 Personen, 300 Fotos, unter 200 ms | erfüllt (`e2e/load.spec.ts`, `e2e/people.spec.ts`), siehe „Letzter Testlauf“ |
| 6 Jede Person über die Suche erreichbar | erfüllt |
| 7 360 und 1.440 px, hell und dunkel, Glas aus und stark | erfüllt (`e2e/acceptance.spec.ts`) |
| 8 Keine schweren Verstöße bei der Barrierefreiheit | erfüllt |
| 9 Demo öffentlich, ohne Anfrage an die App | ohne Anfrage: erfüllt; öffentlich: offen |
| 10 `npm run check` grün | alle Teile grün, siehe „Letzter Testlauf“ |

## Letzter Testlauf

Am 2026-12-22 am Endstand: Typprüfung und beide Builds in Ordnung, 752 Einzeltests und 177 Browsertests bestanden, keiner fehlgeschlagen. 30 Browsertests sind absichtlich ausgelassen, weil sie nur für Handy oder nur für Desktop gelten oder weil sie in WebKit entfallen: Der Glaseffekt ist dort unter Windows nicht darstellbar, und den Abnahmedurchlauf decken in WebKit die übrigen Tests ab.

- Die Teile liefen einzeln, nicht als ein Aufruf von `npm run check`.
- WebKit lief mit einem Test nach dem anderen. Bei voller Last auf dem gedrosselten Rechner (Akkubetrieb) überschritten im Lauf davor vier WebKit-Tests ihre Zeitgrenze oder scheiterten an einer Leistungsgrenze. Zeitgrenzen und Tests blieben unverändert.

## Nachtrag: online geprüft am 2026-12-22

App (`b0f30da`) auf Vercel mit der echten Neon-Datenbank, ohne Anmeldung geprüft: `/api/health` antwortet, alle Daten- und Dateiadressen liefern 401, fremde Herkunft 403, Sicherheitskopfzeilen und `noindex` sind gesetzt, `npm run errors` funktioniert. Die Demo ist öffentlich, lädt nur Dateien von GitHub, und ihr Workflow ist zweimal erfolgreich gelaufen. Damit sind F1 und Erfolgskriterium 9 erfüllt. Anmelden und Speichern mit Foto hat Leandro online ausprobiert und als funktionierend gemeldet.

## Was offen bleibt

- **Echte Gleichzeitigkeit gegen ein echtes Postgres.** PGlite arbeitet Anfragen nacheinander ab. Dass genau eine von zwei gleichzeitigen Speicherungen gewinnt, ist nur dort getestet.
- **Echtes Vercel und Neon mit diesem Stand**: Größengrenzen bei großen Dateien, Zurücksetzen nach `docs/WIEDERHERSTELLUNG.md`.
- **Echtes iPhone**: Fotoauswahl mit HEIC und die Bedienung in Safari. Getestet ist nur WebKit, die Technik hinter Safari.
- **Screenreader**: Namen und Rollen sind automatisch geprüft, angehört hat es niemand.
- **Rechtsfragen zur Demo**: entschieden, ohne Angaben zu veröffentlichen; das Restrisiko steht in [RECHTLICHES.md](RECHTLICHES.md).

## Kleine Beobachtungen, keine Fehler gegen die SPEC

- In „Alle Personen“ öffnet Enter nicht den ersten Treffer, man braucht Tab oder einen Klick.
- Die Personenauswahl im Formular kennt keine Pfeiltasten; Tab und Enter funktionieren.
- Es gibt keine Benachrichtigung bei Fehlern, das Protokoll muss man selbst ansehen.
