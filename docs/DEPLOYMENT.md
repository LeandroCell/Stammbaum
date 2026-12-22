# Einrichtung bei Vercel und Neon

Stand: Phase 5. Logins, Speichern, Fotos, PDFs und ältere Stände sind fertig, die Abnahme fehlt noch. **Noch keine echten Familiendaten eintragen.**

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

Erledigt am 19.12.2026: Die Neon-Datenbank `stammbaum-db` (Gratis-Tarif, Frankfurt) ist nur mit **Production** verbunden. Die Schritte hier und in Abschnitt 3 braucht nur eine neue Einrichtung.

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

Der zweite Befehl darf beliebig oft laufen. Er ändert keine vorhandenen Daten. **Er ist auch nötig, bevor eine Version mit neuen Tabellen oder Spalten veröffentlicht wird**, zuletzt für `files` (Fotos und PDFs) und `tree_snapshots` (ältere Stände). Ohne ihn schlägt danach jedes Speichern fehl. Nach dem Veröffentlichen die App in allen offenen Browserfenstern neu laden.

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

Zeigt `/api/health` einen Fehler mit einer Vorgangsnummer, steht unter derselben Nummer im Vercel-Protokoll (**Logs**) die Art des Fehlers.
