# 0004: Eine Server-Funktion mit eigenem Verteiler

Status: Accepted · Datum: 2026-12-19

## Kontext
Vercel dokumentiert für Projekte ohne Framework weder Adressen mit Platzhaltern wie `api/files/[id].ts` noch, ob Ordner mit Unterstrich ausgenommen sind. Außerdem soll derselbe Server-Code lokal und in Browser-Tests laufen, ohne Vercel-Konto.

## Entscheidung
`api/index.ts` ist die einzige Funktion. Sie leitet alle Anfragen unter `/api/` an `server/app.ts` weiter: eine Funktion `Request → Response` mit Web-Standards. Lokal und in Tests ruft ein kleiner Node-Server dieselbe Funktion mit PGlite auf, einem Postgres, das direkt in Node.js läuft.

## Alternativen
- **Eine Datei je Endpunkt (bisher):** üblich, verteilt aber Anmeldung, Fehlerformat und Kopfzeilen auf viele Stellen.
- **Framework (Hono, Next.js):** für neun Adressen unnötig.

## Folgen
- Anmeldung, Herkunftsprüfung und Fehlerformat stehen an einer Stelle und gelten standardmäßig für alle Adressen.
- PGlite und Neon sind nicht identisch. Nach jeder Veröffentlichung folgt deshalb ein kurzer Test gegen die echte Umgebung.
