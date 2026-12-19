# Stammbaum

Private Web-App, in der zwei Personen gemeinsam einen Familien-Stammbaum pflegen: klassische und runde Ansicht, Personen mit Fotos und Quellen, GEDCOM-Import und -Export.

Die App wird gerade fertiggestellt. Ziel: [SPEC.md](SPEC.md), Stand: [tasks/todo.md](tasks/todo.md).

## Loslegen

Voraussetzung ist Node.js ab Version 22.

```bash
npm install
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm run dev` | Oberfläche mit erfundener Familie, ohne Server |
| `npm run dev:full` | Oberfläche mit Server und lokaler Testdatenbank, Adresse: http://127.0.0.1:5174 |
| `npm test` | Unit-, Komponenten- und Servertests |
| `npm run test:e2e` | Abläufe im echten Browser, vorher einmal `npx playwright install chromium webkit` |
| `npm run check` | Alle Prüfungen gleichzeitig |
| `npm run build` | Typprüfung und Produktions-Build |
| `npm run db:setup` | Tabellen in der echten Datenbank anlegen |
| `npm run user` | Logins anlegen, sperren und Passwörter zurücksetzen, siehe Anleitung |

## Aufbau

- `src/`: Oberfläche in React. Sie lädt und speichert nur über `src/data/treeRepository.ts`.
- `src/domain/`: Regeln für Beziehungen und Änderungen, ohne Oberfläche.
- `server/`: Server-Code. Ohne Anmeldung ist jede Adresse gesperrt, die nicht ausdrücklich öffentlich ist.
- `api/index.ts`: einzige Vercel-Funktion, leitet an `server/` weiter.
- `e2e/`: Browser-Tests, jeder mit eigener Datenbank.

Warum es so gebaut ist, steht in [docs/decisions](docs/decisions). Die Einrichtung bei Vercel beschreibt [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
