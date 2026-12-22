# Wiederherstellung

Was hilft, wenn etwas verloren, gesperrt oder kaputt ist.

## Vorbeugen

Einmal im Monat und vor größeren Umbauten in der App **Weitere Aktionen → GEDCOM exportieren** wählen und die Datei an einem sicheren Ort ablegen. Sie enthält Personen, Daten, Orte, Quellen und Beziehungen, aber **keine Fotos und keine PDFs**. Die Originale davon müssen deshalb bei euch bleiben: Eine Sicherung der Dateien aus der App heraus gibt es nicht.

## Jemand hat etwas Falsches geändert, gelöscht oder importiert

**Weitere Aktionen → Ältere Stände**, den Stand antippen und bestätigen. Fotos und PDFs kommen mit zurück. Der jetzige Stand wird vorher selbst gesichert, man kann also wieder zurück.

Grenzen:
- Es bleiben die letzten 50 Stände. Gesichert wird vor jedem Import, vor jedem Wiederherstellen und beim Speichern höchstens alle 15 Minuten. Was innerhalb von 15 Minuten nacheinander geändert wurde, lässt sich nicht einzeln zurückholen.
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
| `MISSING_DATABASE_URL` | Datenbank nicht mit Vercel verbunden, siehe [Einrichtung](DEPLOYMENT.md), Abschnitt 2 |
| `42P01` oder `42703` | Tabelle oder Spalte fehlt: `npm run db:setup` ausführen |
| `Browser` mit `index-….js:Zeile:Spalte` | Fehler in der Oberfläche. Die Stelle bezieht sich auf den Build dieser Version |

Steht dort nichts, war vielleicht die Datenbank selbst nicht erreichbar. Dann hilft nur das Protokoll von Vercel (**Logs** im Projekt). Im Gratis-Tarif reicht es nur kurz zurück, also gleich nachsehen.

## Eine neue Version ist fehlerhaft

```powershell
npx vercel rollback
```

Das stellt die vorige Version der App wieder her. Die Daten bleiben, wie sie sind. Alle bisherigen Änderungen an der Datenbank fügen nur etwas hinzu, deshalb kommt die vorige Version damit zurecht.

## Die Datenbank ist beschädigt oder weg

1. In Neon nachsehen, ob sich die Datenbank auf einen früheren Zeitpunkt zurücksetzen lässt (**Restore**). Im Gratis-Tarif reicht das nur wenige Stunden zurück, also zuerst versuchen.
2. Sonst eine neue Datenbank anlegen: [Einrichtung](DEPLOYMENT.md), Abschnitte 2 bis 5.
3. Anmelden und die letzte GEDCOM-Datei importieren.
4. Fotos und PDFs aus den Originalen neu hochladen.

Die Schritte 1 bis 3 sind noch nie an der echten Datenbank geübt worden. Der Weg über Export und Import ist mit Tests geprüft.
