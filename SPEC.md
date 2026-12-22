# Spec: Stammbaum – V1

Stand: 2026-12-19 · Status: freigegeben am 2026-12-19

Ersetzt die Spezifikation des Prototyps vom 2026-09-17 (im Git-Verlauf bis `ac2dd78`).

## Ziel

Eine private Web-App, in der zwei Personen (Leandro und ein Freund) gemeinsam einen Familien-Stammbaum pflegen.
Dazu eine öffentliche, vollständig getrennte Demo mit erfundener Familie für das Portfolio.

Unbezahltes, privates Projekt. Ausgelegt auf bis zu 1.000 Personen und einige hundert Fotos in den Gratis-Tarifen.

## Anforderungen

### A. Zugang
- A1: Zwei eigene Logins (Benutzername und Passwort). Keine Registrierung; Konten legt Leandro per Skript an.
- A2: Beide dürfen alles ansehen und bearbeiten.
- A3: Passwörter werden nur gehasht (nicht zurückrechenbar) gespeichert. Jeder kann sein Passwort in der App ändern.
- A4: Nach mehreren Fehlversuchen wird die Anmeldung vorübergehend gesperrt.
- A5: Ein Zugang lässt sich einzeln sperren; dabei enden seine Sitzungen sofort. Abmelden beendet die Sitzung auch auf dem Server.
- A6: Ohne Anmeldung liefert der Server keine Person, kein Foto und kein Dokument aus. Suchmaschinen werden ausgeschlossen.

### B. Daten und Speichern
- B1: Änderungen bleiben nach dem Neuladen und auf anderen Geräten erhalten. Die App zeigt „Wird gespeichert“, „Gespeichert“ oder einen Fehler.
- B2: Hat der andere inzwischen etwas geändert, wird nichts still überschrieben. Es erscheint eine Warnung; die eigene Eingabe bleibt erhalten, bis man sich entscheidet.
- B3: Ist der Server nicht erreichbar, erscheint eine Fehlermeldung mit „Erneut versuchen“, niemals Beispieldaten.
- B4: Ältere Stände werden vor jedem Import und regelmäßig beim Speichern gesichert. Man kann sie mit Datum und Benutzer auflisten und wiederherstellen. Auch vor dem Wiederherstellen wird gesichert. Die letzten 50 Stände bleiben erhalten.
- B5: Ein Import ersetzt den Baum erst nach einer Rückfrage. Sie zeigt vorher, was in der Datei steckt, was nicht übernommen wird und was ersetzt würde.
- B6: Alle Eingaben werden auf dem Server geprüft. Links sind nur mit `http` oder `https` erlaubt.
- B7: Widersprüchliche Beziehungen werden abgelehnt, zum Beispiel ein Nachkomme als eigener Elternteil.

### C. Fotos und Dokumente
- C1: Dateien werden getrennt vom Baum gespeichert und nur angemeldeten Nutzern ausgeliefert.
- C2: Fotos werden vor dem Hochladen auf höchstens 1.600 px Kantenlänge verkleinert. Eingebettete Standortdaten werden dabei entfernt.
- C3: PDFs bis 4 MB. Andere Dateitypen und zu große Dateien werden mit verständlicher Meldung abgelehnt.
- C4: Dateien, auf die weder der aktuelle noch ein gesicherter Stand verweist, werden aufgeräumt.

### D. Stammbaum
- D1: „Klassisch“ und „Rund“ zeigen weiterhin nur Vorfahren; klassisch zusätzlich Partner und wahlweise Geschwister. Alle bekannten Generationen erscheinen, ohne Obergrenze; „Alles zeigen“ zeigt immer den ganzen Baum.
- D2: Eine Suche findet jede Person nach Vor-, Nach- und Geburtsname.
- D3: „Alle Personen“ öffnet eine durchsuchbare, sortierbare Liste wirklich aller Personen. „Jüngste Person“ zentriert den Baum dort auf die zuletzt geborene Person.
- D4: Das Info-Panel zeigt Eltern, Geschwister, Partner und Kinder. Ein Klick springt zur Person.
- D5: Eine Person kann mehrere Partner haben. Kinder gehören zum jeweiligen Elternpaar.
- D5a: Eltern lassen sich von beiden Seiten eintragen: beim Kind als „Vater“ und „Mutter“ oder beim Elternteil als „Kind“. Hat das Kind schon zwei Eltern, wird keiner davon ersetzt, sondern eine Meldung erklärt es.
- D6: Das Entfernen einer Partnerschaft verändert nie die Eltern eines Kindes (heutiger Fehler).
- D7: GEDCOM-Import und -Export bleiben. Export und erneuter Import erhalten Personen, Daten (auch ungefähre wie „um 1890“), Orte, Quellen und Beziehungen. Fotos und Dokumente sind nicht im Export enthalten; darauf weist die App hin.
- D8: Ein leerer Baum führt zur ersten Person oder zum Import.

### E. Gestaltung
- E1: Schlicht, nach Apples Gestaltungsrichtlinien: ruhiger Hintergrund, eine Akzentfarbe, Systemschrift. Die Akzentfarbe ist aus sechs Farben wählbar und wird pro Gerät gemerkt, voreingestellt ist Bernstein. Auch Markierungen, die Browser sonst blau zeichnen (markierter Text, Auswahllisten, Datumsfelder), folgen ihr, soweit der Browser das zulässt. Karten zeigen mit einem Symbol, ob jemand männlich oder weiblich ist; ohne Angabe fehlt es.
- E2: Liquid Glass nur für Bedienelemente (Leisten, Panels, Menüs). Personenkarten sind fast deckend und jederzeit lesbar.
- E3: Die Stärke des Glaseffekts ist stufenlos von „Aus“ über mattes bis zu klarem Glas mit Lichtkante einstellbar und wird pro Gerät gemerkt. Text bleibt in jeder Stufe lesbar.
- E4: Lichtbrechung erscheint, wo der Browser sie beherrscht; sonst weichgezeichnetes Glas. Systemeinstellungen für weniger Transparenz und weniger Bewegung haben Vorrang.
- E5: Heller und dunkler Modus, voreingestellt dunkel, umstellbar auf hell oder nach dem System und pro Gerät gemerkt.
- E6: Ab 360 px Breite vollständig bedienbar. Auf dem Handy öffnen sich Details von unten; Berührungsflächen sind mindestens 44 × 44 px groß.
- E7: Bedienbar per Tastatur und Screenreader, Kontraste nach WCAG 2.2 AA.

### F. Demo und Portfolio
- F1: Eigene öffentliche Demo mit einer glaubwürdigen erfundenen Familie über mindestens vier Generationen, ohne Login.
- F2: Die Demo enthält keine Server-Funktionen und keine Zugangsdaten und kann die echte Datenbank technisch nicht erreichen.
- F3: Alles lässt sich ausprobieren. Änderungen verschwinden beim Neuladen; ein dezenter Hinweis sagt das.
- F4: Screenshots in hoher Auflösung: Desktop und Handy, hell und dunkel, nur erfundene Daten.

## Technik

| Bereich | Wahl |
|---|---|
| Oberfläche | React 18, TypeScript 5, Vite, Tailwind CSS 4, Zustand, D3 (vorhanden) |
| Server | Vercel Functions unter `api/` (vorhanden) |
| Datenbank | Neon Postgres, Region Frankfurt, Gratis-Tarif (1 GB) |
| Dateien | Annahme: ebenfalls in Postgres, in eigener Tabelle; die Entscheidung wird im Plan begründet |
| Demo | Annahme: GitHub Pages aus demselben Repo, da dort kein Server läuft |
| Tests | Vitest (vorhanden), Playwright (neu) |

Wichtige Grenzen: Eine Vercel-Anfrage darf höchstens 4,5 MB groß sein. Neon pausiert nach 5 Minuten ohne Nutzung; der erste Aufruf danach dauert etwas länger. Bei mehr als 5 GB Datenverkehr im Monat stoppt Neon, deshalb speichert der Browser Fotos zwischen.

## Befehle

```bash
npm install
npm run dev          # Oberfläche mit erfundenen Daten
npm test             # Unit- und Komponententests
npm run build        # Typprüfung und Produktions-Build
# Neu:
npm run dev:full     # Oberfläche mit Server und lokaler Testdatenbank
npm run test:e2e     # Abläufe im echten Browser (Playwright)
npm run check        # alle Prüfungen zusammen
npm run build:demo   # Demo-Build ohne Server-Anbindung
npm run user add <Name>  # Zugang anlegen, fragt das Passwort verdeckt ab
```

## Projektstruktur

```
api/            einzige Vercel-Funktion, leitet an server/ weiter
server/         Server-Code: Verteiler, Anmeldung, Datenbank (neu)
db/             Datenbankschema
scripts/        Einrichtung, z. B. Konten anlegen
src/components/ Oberfläche, Tests jeweils daneben
src/domain/     Datenmodell, Beziehungsregeln, GEDCOM (neu)
src/data/       Laden und Speichern
src/layout/     Berechnung der Baumansichten
src/state/      Zustand der Oberfläche
e2e/            Playwright-Tests (neu)
docs/           Einrichtung, Entscheidungen, Screenshots
tasks/          Plan und Aufgabenliste
```

## Code-Stil

Bezeichner und Kommentare auf Englisch, Texte der Oberfläche auf Deutsch. Reine Funktionen für Daten und Layout, benannte Exporte. Kommentare erklären das Warum.

```ts
// Ending a partnership must never change who a child's parents are.
export function removePartnership(families: Family[], familyId: string): Family[] {
  return families.filter((family) => family.id !== familyId || family.childrenIds.length > 0);
}
```

## Teststrategie

- **Unit:** Beziehungen, Layouts, GEDCOM, Eingabeprüfung, Anmeldung.
- **Komponenten:** Formular, Panel, Suche, Liste.
- **Server und Datenbank:** gegen ein echtes Postgres für Tests, nie gegen die echten Daten.
- **Browser (Playwright):** Anmelden, Person anlegen, bearbeiten und löschen, Foto hochladen, Suche, Import, Konflikt, Wiederherstellen; Desktop und Handy.
- Jeder Fehler bekommt zuerst einen Test, der ihn zeigt.
- Bei jedem Hochladen laufen alle Prüfungen automatisch auf GitHub.

## Grenzen

- **Immer:** vor jedem Commit alle Prüfungen; Server-Eingaben prüfen; nur erfundene Daten in Tests, Demo und Screenshots.
- **Vorher fragen:** hochladen, veröffentlichen, Kosten, neue externe Dienste, Änderungen an `Portfolio2026`.
- **Nie:** echte Familiendaten oder Zugangsdaten ins Repo oder in Protokolle; Tests abschwächen; die Demo mit der echten Datenbank verbinden.

## Erfolgskriterien

1. Beide können sich anmelden und dieselben Daten bearbeiten; ohne Anmeldung antwortet jede Daten- und Dateiadresse mit 401.
2. Eine Person mit Foto ist nach dem Neuladen und auf einem zweiten Gerät vorhanden.
3. Bei gleichzeitiger Bearbeitung in zwei Browsern geht keine Änderung unbemerkt verloren.
4. Nach einem Import lässt sich der vorherige Stand vollständig wiederherstellen.
5. Mit 1.000 Personen und 300 Fotos liegt jede Anfrage unter 4,5 MB; Suche und Ansichtswechsel reagieren in unter 200 ms auf einem üblichen Laptop.
6. Jede Person ist über die Suche erreichbar, auch ohne Verbindung zur Mittelpunkt-Person.
7. Alle Abläufe funktionieren bei 360 px und 1.440 px Breite, hell und dunkel, mit Glas „Aus“ und „Stark“.
8. Die automatische Prüfung auf Barrierefreiheit meldet keine schweren Verstöße.
9. Die Demo läuft öffentlich und sendet keine Anfrage an die private App.
10. `npm run check` ist grün.

## Nicht in V1

- Eintrag im Portfolio: auf Wunsch später; Demo und Screenshots werden dafür vorbereitet.
- Weitere Benutzer, unterschiedliche Rechte, Registrierung: nicht benötigt.
- Passwort-Zurücksetzen per E-Mail: bräuchte einen weiteren Dienst; Leandro setzt es per Skript zurück.
- Nachfahren-Ansicht: bewusst ausgelassen, Kinder sind über das Panel erreichbar.
- Originalfotos in voller Auflösung: würde den Gratis-Speicher sprengen.
- Arbeiten ohne Internet, gleichzeitiges Live-Bearbeiten, Zusammenführen zweier Bäume.

## Offene Fragen

Keine, die die Planung aufhalten. Adresse der App und Benutzernamen werden bei der Einrichtung festgelegt.
