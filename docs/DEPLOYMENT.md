# Einrichtung bei Vercel und Neon

Stand: Phase 6. Alles ist fertig und lokal abgenommen, die Veröffentlichung (Aufgabe 6.6) fehlt noch. **Bis dahin keine echten Familiendaten eintragen.**

Abschnitte 1 bis 6 betreffen die private App, Abschnitt 7 die öffentliche Demo. Was hilft, wenn etwas schiefgeht: [WIEDERHERSTELLUNG.md](WIEDERHERSTELLUNG.md).

Die Bezeichnungen in den Oberflächen von Vercel und Neon können leicht abweichen.

## 1. Anmelden und Projekt anlegen

Im Ordner `Stammbaum`:

```powershell
npx vercel login
```

```powershell
npx vercel link
```

Das Projekt `stammbaum` gibt es seit dem 19.12.2026, Adresse: https://stammbaum-jet.vercel.app. Der zweite Befehl ist nur auf einem neuen Rechner nötig, dort das vorhandene Projekt auswählen. Mit GitHub ist es absichtlich nicht verbunden: Veröffentlicht wird nur mit dem Befehl aus Schritt 5.

## 2. Datenbank anlegen

Erledigt am 19.12.2026: Die Neon-Datenbank `stammbaum-db` (Gratis-Tarif, Frankfurt) ist nur mit **Production** verbunden. Die Schritte hier braucht nur eine neue Einrichtung, Abschnitt 3 dagegen auch jede Version mit neuen Tabellen.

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

Der zweite Befehl darf beliebig oft laufen. Er ändert keine vorhandenen Daten. **Er ist auch nötig, bevor eine Version mit neuen Tabellen oder Spalten veröffentlicht wird**, zuletzt für `files` (Fotos und PDFs), `tree_snapshots` (ältere Stände) und `error_log` (Fehlerprotokoll). Ohne die ersten beiden schlägt danach jedes Speichern fehl. Nach dem Veröffentlichen die App in allen offenen Browserfenstern neu laden.

Einmalig vor der ersten Version mit Dateiablage: Frühere Versionen legten hochgeladene Bilder direkt im Baum ab. Solche Einträge lehnt die App jetzt ab, und dann ließe sich nichts mehr speichern. In Neon unter **SQL Editor** prüfen, die Abfrage ändert nichts:

```sql
SELECT tree::text LIKE '%"data:%' AS alte_dateien FROM tree_state;
```

Bei `false` ist alles in Ordnung. Bei `true` vor dem Veröffentlichen diese Einträge in der bisherigen Version entfernen.

## 4. Logins anlegen

Für jede Person einmal, mit dem gewünschten Namen. Das Passwort wird unsichtbar abgefragt und braucht mindestens 6 Zeichen, länger ist sicherer.

```powershell
npm run user add Leandro
```

Dein Freund kann sein Passwort danach in der App unter **Passwort ändern** selbst neu setzen.

| Befehl | Zweck |
|---|---|
| `npm run user password <Name>` | Vergessenes Passwort neu setzen, meldet alle Geräte ab |
| `npm run user lock <Name>` | Zugang sofort sperren |
| `npm run user unlock <Name>` | Zugang wieder freigeben |

## 5. Veröffentlichen

Auch nötig, nachdem die Datenbank verbunden wurde. Erst danach kennt die App sie.

```powershell
npx vercel --prod
```

## 6. Prüfen

- `https://<deine-adresse>/api/health` zeigt `{"ok":true}`. Dann laufen Server und Datenbank zusammen.
- `https://<deine-adresse>/api/tree` zeigt `Nicht angemeldet.`
- Die Startseite zeigt die Anmeldung, und beide Logins funktionieren.

Nach dem Veröffentlichen und wann immer jemand einen Fehler meldet, ins Fehlerprotokoll sehen:

```powershell
npm run errors
```

Es zeigt Zeit, Ort und Art der letzten 50 Fehler, ohne Namen und Inhalte. Eine Benachrichtigung gibt es nicht. Die Bedeutung der Angaben steht in [WIEDERHERSTELLUNG.md](WIEDERHERSTELLUNG.md). Zeigt schon `/api/health` einen Fehler, ist vielleicht die Datenbank nicht erreichbar. Dann steht er nur im Vercel-Protokoll (**Logs**).

## 7. Demo auf GitHub Pages

Die Demo ist ein eigener Build ohne Server und ohne Zugangsdaten. Sie wird nie von selbst veröffentlicht. Vorher klären: [RECHTLICHES.md](RECHTLICHES.md).

1. Der Arbeitszweig muss in `main` übernommen sein: GitHub bietet den Ablauf nur an, wenn er dort liegt, und lässt Veröffentlichungen nur von dort zu.
2. Einmalig auf GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Actions → Demo veröffentlichen → Run workflow**. Der Ablauf baut die Demo, prüft sie und stellt sie online.
4. Adresse öffnen: https://leandrocell.github.io/Stammbaum/. In den Entwicklerwerkzeugen des Browsers (**F12 → Netzwerk**) dürfen nur Anfragen an `leandrocell.github.io` erscheinen.

Lokal ansehen:

```powershell
npm run dev
```

Abschalten: **Settings → Pages → Unpublish site**.
