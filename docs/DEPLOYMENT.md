# Einrichtung bei Vercel und Neon

Stand: Phase 1. Veröffentlicht wird zunächst nur das Gerüst. Anmelden kann sich noch niemand, und alle Daten sind gesperrt. **Noch keine echten Familiendaten eintragen.**

Die Bezeichnungen in den Oberflächen von Vercel und Neon können leicht abweichen.

## 1. Anmelden und Projekt anlegen

Im Ordner `Stammbaum`:

```powershell
npx vercel login
```

```powershell
npx vercel link
```

Beim zweiten Befehl ein neues Projekt anlegen, zum Beispiel `stammbaum`. Ist das GitHub-Repo mit dem Projekt verbunden, veröffentlicht Vercel künftig jeden Stand von `main` automatisch.

## 2. Datenbank anlegen

1. Im Vercel-Projekt den Bereich **Storage** öffnen und eine **Neon**-Datenbank (Postgres) anlegen.
2. Gratis-Tarif und Region **Frankfurt** wählen.
3. Beim Verbinden nur die Umgebung **Production** auswählen, nicht **Preview**. Sonst hätten Vorschau-Versionen Zugriff auf die echten Daten.
4. Unter **Settings → Environment Variables** prüfen, dass `DATABASE_URL` vorhanden ist.

## 3. Tabellen anlegen

Der erste Befehl holt die Zugangsdaten in die Datei `.env.local`. Sie bleibt auf deinem Rechner und wird nie hochgeladen.

```powershell
npx vercel env pull .env.local --environment=production
```

```powershell
npm run db:setup
```

Der zweite Befehl darf beliebig oft laufen. Er ändert keine vorhandenen Daten.

## 4. Veröffentlichen

```powershell
npx vercel --prod
```

## 5. Prüfen

- `https://<deine-adresse>/api/health` zeigt `{"ok":true}`. Dann laufen Server und Datenbank zusammen.
- `https://<deine-adresse>/api/tree` zeigt `Nicht angemeldet.`
- Die Startseite zeigt die Anmeldung, die erst ab Phase 2 funktioniert.

Zeigt `/api/health` einen Fehler mit einer Vorgangsnummer, steht unter derselben Nummer im Vercel-Protokoll (**Logs**) die Art des Fehlers.
