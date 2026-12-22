# Wiederherstellung

Was hilft, wenn etwas verloren, gesperrt oder kaputt ist.

## Vorbeugen

Einmal im Monat und vor größeren Umbauten in der App **Weitere Aktionen → GEDCOM exportieren** wählen und die Datei an einem sicheren Ort ablegen. Sie enthält Personen, Daten, Orte, Quellen und Beziehungen, aber **keine Fotos und keine PDFs**. Die Originale davon müssen deshalb bei euch bleiben: Eine Sicherung der Dateien aus der App heraus gibt es nicht.

## Jemand hat etwas Falsches geändert, gelöscht oder importiert

**Weitere Aktionen → Ältere Stände**, den Stand antippen und bestätigen. Fotos und PDFs kommen mit zurück. Der jetzige Stand wird vorher selbst gesichert, man kann also wieder zurück.

Grenzen:
- Es bleiben die letzten 50 Stände. Gesichert wird vor jedem Import, vor jedem Wiederherstellen, beim Speichern derselben Person höchstens alle 15 Minuten und jedes Mal, wenn der andere weiterarbeitet. Was eine Person innerhalb von 15 Minuten nacheinander ändert, lässt sich nicht einzeln zurückholen. Arbeiten beide abwechselnd, sind die 50 Stände schneller verbraucht.
- Nach „Alle älteren Stände löschen“ sind sie endgültig weg.

## Passwort vergessen oder Gerät verloren

```powershell
npm run user password <Name>
```

Das setzt ein neues Passwort und meldet alle Geräte ab. Nur sperren:

```powershell
npm run user lock <Name>
```

## Die App zeigt „Interner Fehler (Vorgang …)“ oder stürzt ab

```powershell
npm run errors
```

Die Liste zeigt die letzten 50 Fehler mit Zeit, Ort und Art, keine Namen und keine Inhalte. Die Vorgangsnummer aus der Meldung steht am Ende der Zeile.

| Angabe | Bedeutung |
|---|---|
| `42P01` oder `42703` | Tabelle oder Spalte fehlt: `npm run db:setup` ausführen |
| `Browser` mit `index-….js:Zeile:Spalte` | Fehler in der Oberfläche. Die Stelle bezieht sich auf den Build dieser Version |

Steht dort nichts, war vielleicht die Datenbank selbst nicht erreichbar. Dann hilft nur das Protokoll von Vercel (**Logs** im Projekt). Im Gratis-Tarif reicht es nur kurz zurück, also gleich nachsehen. `MISSING_DATABASE_URL` heißt dort: Die Datenbank ist nicht mit Vercel verbunden, siehe [Einrichtung](DEPLOYMENT.md), Abschnitt 2.

## Eine neue Version ist fehlerhaft

**Nie auf eine Version vor Phase 5 zurückgehen**, also auf keine von vor der Veröffentlichung in Aufgabe 6.6. Diese Versionen sichern vor einem Import keinen älteren Stand, ein Import dort überschreibt den Baum also endgültig. Die ältesten von ihnen können außerdem nichts mehr speichern, sobald ein hochgeladenes Foto im Baum steht. Direkt nach der ersten Veröffentlichung hilft deshalb nur, den Fehler zu beheben und neu zu veröffentlichen.

Sonst:

1. Falls die App noch öffnet, zuerst **GEDCOM exportieren**.
2. Die vorige Version wiederherstellen. Die Daten bleiben, wie sie sind.

```powershell
npx vercel rollback
```

3. Danach schaltet Vercel neue Versionen möglicherweise nicht mehr von selbst frei. Ist der Fehler behoben und neu veröffentlicht, die neue Version ausdrücklich freigeben. Die Adresse nennt der Befehl zum Veröffentlichen:

```powershell
npx vercel promote <Adresse>
```

Im Gratis-Tarif geht es nur eine Version zurück. An der echten App ist das noch nie geübt worden.

## Die Datenbank ist beschädigt oder weg

1. Falls die App noch öffnet, zuerst **GEDCOM exportieren**.
2. In Neon nachsehen, ob sich die Datenbank auf einen früheren Zeitpunkt zurücksetzen lässt (**Restore**). Im Gratis-Tarif reicht das nur wenige Stunden zurück, also bald versuchen. Alles, was nach dem gewählten Zeitpunkt eingetragen wurde, fehlt danach.
3. Hilft das nicht, im Vercel-Projekt unter **Storage** die alte Datenbank vom Projekt **trennen, aber nicht löschen**. Sonst bleibt `DATABASE_URL` bei der alten, und alle weiteren Schritte landen dort.
4. Eine neue Datenbank anlegen: [Einrichtung](DEPLOYMENT.md), Abschnitte 2 bis 5. Vor `npm run db:setup` in `.env.local` prüfen, dass bei `DATABASE_URL` ein anderer Server steht als vorher.
5. Anmelden und die letzte GEDCOM-Datei importieren.
6. Fotos und PDFs aus den Originalen neu hochladen.
7. Erst wenn alles stimmt, die alte Datenbank löschen.

Diese Schritte sind noch nie an der echten Datenbank geübt worden. Der Weg über Export und Import ist mit Tests geprüft.
