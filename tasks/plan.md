# Umsetzungsplan: Stammbaum V1

Grundlage: [SPEC.md](../SPEC.md) · Aufgaben: [todo.md](todo.md) · Stand: 2026-12-19 · freigegeben am 2026-12-19

## Überblick

Der Prototyp bleibt die Basis: Layouts, GEDCOM und die 177 Tests sind brauchbar. Neu entstehen Anmeldung, sicheres Speichern, Dateiablage und Oberfläche. Nach jeder Phase ist die App lauffähig.

| Phase | Ergebnis |
|---|---|
| 1 Gerüst | Alle Schichten laufen zusammen, alle Prüfungen mit einem Befehl |
| 2 Zugang und Speichern | Zwei Logins, sicheres Speichern, Warnung bei Konflikten |
| 3 Gestaltung | Neue Oberfläche mit einstellbarem Glas, Handy, Dunkelmodus |
| 4 Stammbaum | Suche, Liste, Verwandte, mehrere Partner, besseres GEDCOM |
| 5 Dateien und Stände | Fotos, PDFs, ältere Stände wiederherstellen |
| 6 Demo und Abschluss | Demo, Screenshots, Dokumentation, Veröffentlichung |

Die Gestaltung kommt vor den Funktionen, damit neue Teile gleich im endgültigen Aussehen entstehen.

## Architektur

```
Oberfläche (React)
   │  ruft reine Funktionen auf: src/domain (Baum → Baum)
   ▼
TreeRepository ──────────────┐
   │ Server-Ausführung       │ Demo-Ausführung (Arbeitsspeicher)
   ▼                         ▼
api/index.ts            GitHub Pages, kein Server
   ▼
server/app.ts   Anmeldung, Herkunftsprüfung, Eingabeprüfung, Fehlerformat
   ▼
Datenbank: Neon (echt) · PGlite (lokal und Tests)
```

Entscheidungen mit Begründung:
1. [Baum als Ganzes speichern, mit Revisionsnummer](../docs/decisions/0001-speichern-als-ganzer-baum-mit-revision.md)
2. [Eigene Anmeldung mit Sitzungen in der Datenbank](../docs/decisions/0002-eigene-anmeldung-ohne-zusatzdienst.md)
3. [Fotos und PDFs in Postgres](../docs/decisions/0003-dateien-in-postgres.md)
4. [Eine Server-Funktion mit eigenem Verteiler](../docs/decisions/0004-eine-server-funktion.md)
5. [Demo als eigener Build](../docs/decisions/0005-demo-als-eigener-build.md)
6. [Fehlerprotokoll in der Datenbank](../docs/decisions/0006-fehlerprotokoll-in-der-datenbank.md)

### Schnittstelle des Servers

| Adresse | Zweck |
|---|---|
| `POST /api/session`, `DELETE /api/session` | Anmelden, Abmelden |
| `PUT /api/password` | Eigenes Passwort ändern |
| `GET /api/tree`, `PUT /api/tree` | Laden; Speichern mit `baseRevision`, bei Konflikt 409 mit neuem Stand |
| `GET /api/snapshots` | Ältere Stände auflisten |
| `POST /api/restorations` | Stand wiederherstellen, ebenfalls mit `baseRevision` |
| `DELETE /api/snapshots` | Alle älteren Stände löschen |
| `POST /api/errors` | Absturz im Browser melden, nur Art und Stelle |
| `POST /api/files`, `GET /api/files/:id` | Datei hochladen und abrufen, `?size=thumb` für die Vorschau |

Fehler haben immer die Form `{ "error": { "code": "…", "message": "…" } }`. Wiederholtes Speichern mit derselben Revision ist ungefährlich: Es gelingt höchstens einmal.

### Tabellen
`users`, `sessions`, `login_attempts`, `tree_state` (eine Zeile), `tree_snapshots`, `files`, `error_log`. Die Beispieltabellen `people` und `families` entfallen; es gibt noch keine echten Daten.

### Neue Pakete
`zod` (Eingabeprüfung) und `lucide-react` (Symbole). Nur für Entwicklung: `@electric-sql/pglite`, `@playwright/test`, `@axe-core/playwright` (Barrierefreiheit). Alle kostenlos und mit freier Lizenz.

## Sicherheit

Zu schützen: Daten lebender Personen, Fotos, Dokumente, Zugangsdaten.

| Gefahr | Gegenmaßnahme |
|---|---|
| Passwörter ausprobieren | Sperre nach 5 Fehlversuchen je Name und Adresse sowie 20 je Adresse in 15 Minuten; mindestens 6 Zeichen (auf Wunsch von 12 gesenkt) |
| Fremder sperrt deinen Freund absichtlich aus | Zähler gilt je Name **und** Netzwerkadresse, nie nur für den Namen |
| Herausfinden, welche Namen existieren | Gleiche Meldung und gleiche Rechenzeit bei unbekanntem Namen |
| Gestohlenes Cookie oder kopierte Datenbank | Datenbank kennt nur Hashes; Sitzungen einzeln beendbar |
| Fremde Seite löst Änderungen aus | `SameSite=Strict` und Prüfung der Herkunft |
| Neue Adresse ohne Anmeldeprüfung | Alles ist gesperrt, außer Anmelden; ein Test prüft jede Adresse |
| Schadcode in Texten, Links oder PDFs | Nur `http(s)`-Links, strenge CSP (Regeln, was die Seite laden darf), PDFs nur als Download |
| Als Foto getarnte Datei | Server prüft den echten Dateiinhalt; SVG nicht erlaubt |
| Persönliche Daten in Protokollen | Nur Fehlerart, Fehlercode, Adressmuster und Vorgangsnummer werden protokolliert, jeder Wert gegen ein festes Muster geprüft |
| Vorschau-Versionen mit echten Daten | Datenbankzugang nur für die echte App, nicht für Vorschauen |

**Persönliche Daten:** Gelöschte Personen stecken noch in älteren Ständen, bis diese verdrängt werden. Für die endgültige Löschung gibt es „Alle älteren Stände löschen“ mit Rückfrage.

## Gestaltung

Entwurf zum Ausprobieren: [docs/design/entwurf.html](../docs/design/entwurf.html) (Glasregler und Hell/Dunkel unten rechts)

- **Produkt:** Zwei Freunde tragen zusammen, was sie über eine Familie wissen.
- **Charakter:** ruhig, genau, vertraut.
- **Welt:** Fotoplatten aus Glas und das Familienalbum bei Tageslicht. Daher neutrale Flächen mit einem Hauch Grün und ein Blattgrün als einzige Akzentfarbe.
- **Moment:** Der Baum selbst. Die Abstammungslinie zur gewählten Person leuchtet grün, alles andere tritt zurück.
- **Erkennungszeichen:** Klares Glas, durch das der Baum scheint. Die früher geplante Lebenslinie auf den Karten entfällt auf Wunsch; dort steht jetzt ein Symbol für männlich oder weiblich.

| Rolle | Hell | Dunkel |
|---|---|---|
| Hintergrund | `#EDF0EE` | `#101312` |
| Karte | `#FFFFFF` | `#1E2321` |
| Text | `#17201B` | `#EEF2EF` |
| Zweittext | `#53605A` | `#A9B4AE` |
| Akzent | `#2B6B4C` | `#86CBA5` |

- Berechnete Kontraste im Entwurf: auf Karten und Hintergrund mindestens 5,7:1, auf Glas in stärkster Stufe über dem Hintergrund mindestens 5,0:1. Gefordert sind 4,5:1.
- **Glas bleibt lesbar:** In klarster Stufe behält es 30 % eigene Farbe. Der Filter dahinter begrenzt, wie dunkel (hell) oder hell (dunkel) der Hintergrund höchstens wird. So hält Text 4,5:1 selbst über reinem Schwarz oder Weiß. Ein Test rechnet das für alle Stufen und Akzentfarben nach, ein Browser-Test misst es am Bild. Chromium schneidet nur das zu Helle ab, andere Browser dunkeln im dunklen Modus gleichmäßig ab, weil das Abschneiden dort nicht gemessen ist. Echtes Safari ist noch nicht geprüft.
- **Der Hintergrund ist immer einfarbig.** Farbflächen hinter dem Glas waren eingebaut und sind auf Wunsch wieder entfernt.
- **Hell/Dunkel in der App** weicht von Apples Empfehlung ab (nur Systemeinstellung), auf ausdrücklichen Wunsch. Voreingestellt sind dunkel und Bernstein.
- **Fenster mit Eingaben sind deckend**, anders als im Entwurf: Dort stehen rote Fehlermeldungen, die auf Glas nicht sicher lesbar wären.
- Die Verbindungslinien sind dunkler als im Entwurf (3:1 statt 2:1), damit man sie erkennt.
- Systemschrift, Symbole aus Lucide, Glas nur für Leiste, Panel, Menüs und Dialoge.
- Desktop: Panel links, Werkzeuge rechts oben. Handy: Suche oben, Details als Blatt von unten.
- Bewegung kurz und sparsam, bei „weniger Bewegung“ aus.

## Teststrategie

- Regeln, GEDCOM und Layouts: Vitest, Test zuerst.
- Server: dieselbe Funktion wie im Betrieb gegen PGlite, ohne nachgebaute Datenbank.
- Abläufe: Playwright in Chromium (Desktop und Handy), ein kurzer Durchlauf auch in WebKit, der Technik hinter Safari.
- `npm run check` startet Typprüfung und Tests gleichzeitig, damit es schnell bleibt. GitHub führt dasselbe bei jedem Hochladen aus.
- Nach jeder Phase: Review und unabhängige Prüfung durch `pruefer`, bei Anmeldung und Dateien sofort nach der Aufgabe.

## Risiken

| Risiko | Auswirkung | Vorgehen |
|---|---|---|
| Server-Code läuft lokal, aber nicht bei Vercel | hoch | Früh in Phase 1 probeweise veröffentlichen, nur mit erfundenen Daten |
| Glas ruckelt auf schwachen Geräten | mittel | Wenige Glasflächen, Lichtbrechung nur in Chromium und abschaltbar |
| Sehr große Bäume werden langsam | mittel | Nur sichtbare Karten zeichnen; Messung mit 1.000 Personen |
| Neon-Konto gesperrt oder verloren | hoch | GEDCOM-Export als zweite Sicherung; er enthält keine Fotos, die Originale behält dein Freund |
| Fremde GEDCOM-Dateien mit ungewohntem Format | mittel | Ältere Zeichensätze, lange Notizen und ungenaue Daten testen; vorher Vorschau und Sicherung |

## Was du selbst tun musst

1. **Während Phase 1:** Zugriff auf dein vorhandenes Vercel-Konto freigeben und darüber die Neon-Datenbank anlegen. Du bekommst eine Schritt-für-Schritt-Anleitung. Passwörter und Schlüssel gibst nur du ein. Verzögert sich das, arbeite ich lokal weiter.
2. **Vor dem Hochladen:** jeweils dein Okay für GitHub und die Veröffentlichung.
3. **Phase 6:** beide Zugänge per Skript anlegen und mit deinem Freund ausprobieren.
