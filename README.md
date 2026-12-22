# Stammbaum

Private Web-App, in der zwei Personen gemeinsam einen Familien-Stammbaum pflegen: klassische und runde Ansicht, Suche, Fotos, PDFs und Quellen, ältere Stände zum Zurückholen, GEDCOM-Import und -Export (das übliche Austauschformat für Stammbäume).

Dazu gehört eine öffentliche Demo mit einer erfundenen Familie. Sie läuft ohne Server und kann die private App nicht erreichen.

![Der Stammbaum der erfundenen Familie Petersen auf dem Desktop](docs/screenshots/baum-desktop-dunkel.png)

Alle Bilder liegen in [docs/screenshots](docs/screenshots) und zeigen nur erfundene Personen.

## Loslegen

Voraussetzung ist Node.js ab Version 22.

```bash
npm install
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm run dev` | Demo mit erfundener Familie, ohne Server |
| `npm run dev:full` | App mit Server und lokaler Testdatenbank, Adresse: http://127.0.0.1:5174, Zugang steht in der Ausgabe |
| `npm test` | Unit-, Komponenten- und Servertests |
| `npm run test:e2e` | Abläufe im echten Browser, vorher einmal `npx playwright install chromium webkit` |
| `npm run check` | Alle Prüfungen gleichzeitig |
| `npm run build` | Typprüfung und Produktions-Build nach `dist/` |
| `npm run build:demo` | Typprüfung und Demo-Build nach `dist-demo/` |
| `npm run screenshots` | Bilder in `docs/screenshots` neu aufnehmen |

Diese Befehle arbeiten mit der echten Datenbank und brauchen `.env.local`, siehe [Einrichtung](docs/DEPLOYMENT.md):

| Befehl | Zweck |
|---|---|
| `npm run db:setup` | Tabellen anlegen und ergänzen |
| `npm run user` | Zugänge anlegen, sperren und Passwörter zurücksetzen |
| `npm run errors` | Die letzten 50 Fehler der App anzeigen |

In sehr langen Ordnerpfaden scheitern unter Windows die Download-Tests in WebKit. Dann hilft `npx playwright test --output=<kurzer Pfad>` nach `npx vite build` und `npx vite build --mode demo`.

## Aufbau

- `src/`: Oberfläche in React. `src/data/repository.ts` entscheidet beim Bauen, ob sie mit dem Server spricht oder als Demo im Arbeitsspeicher bleibt.
- `src/domain/`: Regeln für Beziehungen und Änderungen, ohne Oberfläche.
- `src/layout/`: Berechnung der Baumansichten.
- `server/`: Server-Code. Ohne Anmeldung ist jede Adresse gesperrt, die nicht ausdrücklich öffentlich ist.
- `api/index.ts`: einzige Vercel-Funktion, leitet an `server/` weiter.
- `e2e/`: Browser-Tests, jeder mit eigener Datenbank.

## Weiterlesen

- [Einrichtung und Veröffentlichung](docs/DEPLOYMENT.md)
- [Wiederherstellung, wenn etwas schiefgeht](docs/WIEDERHERSTELLUNG.md)
- [Impressum und Datenschutz: was noch zu klären ist](docs/RECHTLICHES.md)
- [Warum es so gebaut ist](docs/decisions)
- [Anforderungen](SPEC.md), [Plan](tasks/plan.md) und [Stand](tasks/todo.md)
