# Aufgaben: Stammbaum V1

Plan: [plan.md](plan.md). Für jede Aufgabe gilt zusätzlich: Test zuerst, `npm run check` grün, Änderungen gelesen, lokal committet. Buchstaben verweisen auf SPEC.md.

## Phase 1: Gerüst
- [x] **1.1 Arbeitszweig und ein Prüfbefehl.** `npm run check` prüft Typen (auch Server-Code, der heute nicht geprüft wird), Tests und Build. Prüfung: Befehl grün, absichtlicher Typfehler im Server wird erkannt.
- [x] **1.2 Server-Grundgerüst.** `server/app.ts` mit Verteiler und Fehlerformat, Datenbankzugriff für Neon und PGlite, `npm run dev:full`. Prüfung: Test ruft `GET /api/health` mit Datenbankabfrage auf. Nach 1.1.
- [x] **1.3 `TreeRepository`.** Oberfläche lädt über die Schnittstelle; Server- und Demo-Ausführung. Prüfung: beide bestehen dieselben Tests. Nach 1.2.
- [x] **1.4 Playwright.** Ein Durchstich im Browser: Seite öffnen, Baum aus der Testdatenbank sehen. Prüfung: `npm run test:e2e` grün auf Desktop und Handy. Nach 1.3.
- [x] **1.5 Automatische Prüfung auf GitHub.** Workflow führt alle Prüfungen aus, veröffentlicht nichts. Prüfung: erster Lauf grün (nach deinem Okay zum Hochladen). Nach 1.4.
- [x] **1.6 Probeveröffentlichung.** Anleitung für Vercel und Neon, Region Frankfurt, erfundene Daten. Prüfung: `/api/health` antwortet online. Braucht deine Konten. Nach 1.2.
- [x] **Stopp 1:** Review und `pruefer` am 2026-12-19, fünf Befunde behoben. Offen bleibt 1.6 (Probeveröffentlichung), wartet auf Leandros Okay.

## Phase 2: Zugang und Speichern
- [x] **2.1 Anmelden und Abmelden (A1, A3, A6).** Tabellen, Passwort-Hash, Sitzung, `user:add`. Prüfung: jede Adresse außer Anmelden antwortet ohne Sitzung mit 401.
- [x] **2.2 Schutz gegen Ausprobieren (A4).** Zähler in der Datenbank. Prüfung: Sperre greift, läuft ab und trifft keine andere Netzwerkadresse. Nach 2.1.
- [x] **2.3 Passwort ändern und Zugang sperren (A3, A5).** Prüfung: andere Sitzungen enden sofort. Nach 2.1.
- [x] **2.4 Sicherheitskopfzeilen und Herkunftsprüfung.** Prüfung: Anfrage von fremder Herkunft wird abgelehnt. Nach 2.1.
- [ ] **Sofortprüfung:** `pruefer` und `security-and-hardening` für 2.1 bis 2.4.
- [x] **2.5 Beziehungsregeln als reine Funktionen (B7, D5, D6).** Behebt den Elternverlust; Kreise werden abgelehnt. Prüfung: zuerst ein Test, der den heutigen Fehler zeigt.
- [x] **2.6 Speichern mit Revision (B1, B6).** Eingabeprüfung, eine Datenbankanweisung. Prüfung: zwei gleichzeitige Speicherungen ergeben genau einen Erfolg und einen 409. Nach 2.1 und 2.5.
- [x] **2.7 Speicherstatus und Ausfälle (B1, B3).** Prüfung: Browser-Test mit unterbrochener Verbindung zeigt Fehler und „Erneut versuchen“, keine Beispieldaten. Nach 2.6.
- [x] **2.8 Konfliktdialog (B2).** Prüfung: Browser-Test mit zwei Fenstern, keine Eingabe geht verloren. Nach 2.6.
- [x] **Stopp 2:** `pruefer` für Anmeldung und Speichern am 2026-12-19, Befunde mit Tests behoben. Online mit Datenbank. Offen: erstes echtes Anmelden und Speichern online.

## Phase 3: Gestaltung
- [x] **3.1 Farben, Schrift und Grundbausteine (E1, E5, E7).** Prüfung: Kontrasttest für alle Farbpaare, hell und dunkel.
- [x] **3.2 Glas mit Regler (E2 bis E4).** Prüfung: Text lesbar bei 0, 50 und 100 %, Systemeinstellungen haben Vorrang, Wert bleibt erhalten. Nach 3.1.
- [x] **3.3 Karten mit Lebenslinie und hervorgehobene Abstammung.** Prüfung: fehlende und ungenaue Daten, Auswahl ändert die Linie. Nach 3.1.
- [x] **3.4 Werkzeugleiste und Menü.** Prüfung: bedienbar ab 360 px, per Tastatur. Nach 3.2.
- [x] **3.5 Info-Panel und Blatt von unten (E6).** Prüfung: Wischen, Escape, Fokus kehrt zurück. Nach 3.2.
- [x] **3.6 Formular, Anmeldung, Dialoge.** Fokus bleibt im offenen Dialog. Prüfung: alle bisherigen Formulartests grün. Nach 3.2.
- [x] **3.7 Baumsteuerung.** Sanftes Zentrieren, Zoomknöpfe, nur sichtbare Karten. Prüfung: 1.000 Personen, Ansichtswechsel unter 200 ms. Nach 3.3.
- [x] **3.8 Klares Glas, Akzentfarbe, Hell/Dunkel, Geschlechtssymbol statt Lebenslinie (E1, E3, E5).** Prüfung: Kontrast für alle Farben und Stufen, Messung im Browser, Auswahl bleibt erhalten.
- [x] **Stopp 3:** Ansicht im Browser, `unslop`, dann `apple-design`, Prüfung auf Barrierefreiheit, `pruefer`, Bericht mit Screenshots.

## Phase 4: Stammbaum
- [x] **4.1 Suche (D2).** Umlaute und Geburtsnamen. Prüfung: findet auch unverbundene Personen.
- [x] **4.2 Liste „Alle Personen“ (D3).** Prüfung: Anzahl stimmt mit den Daten überein. Nach 4.1.
- [x] **4.3 Verwandte im Panel (D4).** Prüfung: Kinder aus mehreren Partnerschaften richtig zugeordnet.
- [x] **4.4 Mehrere Partner im Formular (D5).** Prüfung: hinzufügen, entfernen, Kinder behalten ihre Eltern.
- [x] **4.5 Besserer GEDCOM-Austausch (D7).** Geburtsname, „um 1890“, lange Notizen, ältere Zeichensätze. Beendete Partnerschaften (`isPartnership: false`) bleiben erhalten. Prüfung: Export und Import ergeben dieselben Daten.
- [x] **4.6 Leerer Baum und Import mit Vorschau (B5, D8).** Prüfung: Abbrechen ändert nichts.
- [x] **Stopp 4:** Ansicht im Browser, Review, `pruefer`, Bericht.

## Phase 5: Dateien und Stände
Stand 2026-12-22: Phase 5 ist fertig, Zweig `feat/dateien`, die Commits nach `7b72745` sind weder hochgeladen noch veröffentlicht. Weiter mit Phase 6.

- Dateien liegen in `files`, der Baum enthält nur `/api/files/<Kennung>` (`src/domain/links.ts`).
- Aufgeräumt wird nach jedem Speichern, das einen Stand sichert, und beim Löschen aller Stände (`removeUnusedFiles` in `server/files.ts`). Nie gespeicherte Dateien bleiben 30 Tage, so lange wie eine Anmeldung. Wer ein Formular länger offen lässt, müsste das Foto erneut hochladen. Dateien aus gelöschten Ständen (`files.is_released`) warten nicht.
- Ändert man im Konflikt ein hochgeladenes Bild oder Dokument, das der andere entfernt hat, entfällt die ganze Änderung an dieser Person mit Begründung im Dialog. Neue Einträge, Quellen und Links nach außen bleiben erhalten.
- Nicht geprüft: echte Gleichzeitigkeit von Speichern, Wiederherstellen und Löschen. PGlite kennt nur eine Verbindung; die Sperren sind durchdacht, aber nur gegen echtes Postgres nachweisbar. Dafür fehlt eine Zustimmung: entweder lokal `@embedded-postgres/windows-x64` und `pg` installieren oder einen Postgres-Dienst im GitHub-Lauf einrichten.
- Ältere Stände: `tree_snapshots`, geschrieben nur in `replaceTree` (`server/tree.ts`). Datum und Benutzer in der Liste sind die des gesicherten Standes selbst, nicht die der Sicherung. Vor Import und Wiederherstellen speichert die Oberfläche erst alles Offene, sonst fehlte es im gesicherten Stand.
- Der GitHub-Lauf für `7b72745` war rot: Ein einzelner Ansichtswechsel in WebKit dauerte auf dem ausgelasteten Rechner 623 ms. Der Test wertet jetzt den mittleren von fünf Wechseln je Richtung, Grenze weiter 200 ms. Im Lauf für `20520ee` war er grün. Rot war dort nur `snapshots.spec.ts`: „wiederherzustellen“ passte bei doppelter Schriftgröße nicht aufs Handy. Lange Wörter brechen jetzt überall um, der Test hängt nicht mehr von der Schrift des Rechners ab.
- Vor dem Veröffentlichen: `npm run db:setup` und die Abfrage aus docs/DEPLOYMENT.md, Abschnitt 3. Danach offene Browserfenster neu laden: Alte Fenster melden einen Import nicht als solchen, dann wird davor nicht in jedem Fall gesichert.
- Nicht geprüft: echtes iPhone (HEIC-Fotos), echtes Vercel und Neon.
- In sehr langen Ordnerpfaden scheitern unter Windows die Download-Tests in WebKit. Dann hilft `npx playwright test --output=<kurzer Pfad>`.

- [x] **5.1 Dateien speichern und ausliefern (C1, C3).** Prüfung: 401 ohne Sitzung, getarnte und zu große Dateien abgelehnt.
- [x] **5.2 Fotos verkleinern und anzeigen (C2).** Prüfung: höchstens 1.600 px, keine Standortdaten mehr enthalten. Nach 5.1.
- [x] **5.3 PDFs und Quellen im Formular (C3).** Prüfung: Hochladen, Öffnen, Entfernen. Nach 5.1.
- [x] **Sofortprüfung:** `pruefer` und `security-and-hardening` für 5.1 bis 5.3 am 2026-12-22, keine Sicherheitslücke, Befunde mit Tests behoben.
- [x] **5.4 Ältere Stände sichern und wiederherstellen (B4).** Prüfung: Import, dann Wiederherstellen ergibt den vorherigen Stand samt Fotos. Nach 5.1.
- [x] **5.5 Aufräumen (C4) und alle älteren Stände löschen.** Prüfung: verwendete Dateien bleiben immer erhalten. Nach 5.4.
- [x] **5.6 Belastungsprobe.** 1.000 Personen, 300 Fotos. Prüfung: jede Anfrage unter 4,5 MB, Suche unter 200 ms. Nach 5.5.
- [x] **Stopp 5:** Ansicht im Browser, `unslop`, dann `apple-design`, `pruefer` am 2026-12-22, alle sechs Befunde behoben (fünf mit Test, einer am Test selbst).

## Phase 6: Demo und Abschluss
Stand 2026-12-22: 6.1 bis 6.5 sind fertig und in `main`. Die Demo ist seit dem 2026-12-22 online und dort geprüft (https://leandrocell.github.io/Stammbaum/). Die private App ist seit demselben Tag mit `b0f30da` online: Tabellen ergänzt, ohne Anmeldung überall 401, Kopfzeilen geprüft. Den Kurztest mit Anmelden und Speichern hat Leandro am selben Tag gemacht: alles klappt. V1 ist damit fertig. Danach kam „Jüngste Person“ in der Personenliste dazu (D3). Die Demo geht ohne Impressum und Datenschutzerklärung online, so entschieden am 2026-12-22 ([RECHTLICHES.md](../docs/RECHTLICHES.md)). `pruefer` am 2026-12-22: zehn Befunde behoben oder, bei absichtlich gefälschten Meldungen, in ADR 0006 festgehalten.
Offen: echte Gleichzeitigkeit gegen ein echtes Postgres ist nicht getestet, weitere offene Punkte stehen in der Abnahme.
- [x] **6.1 Erfundene Familie und Demo-Build (F1 bis F3).** Prüfung: keine Server-Adressen im Build, keine Anfragen nach außen.
- [x] **6.2 Screenshots (F4).** Per Befehl neu erzeugbar. Nach 6.1.
- [x] **6.3 Fehler im Betrieb erkennen.** Fehlerprotokoll ohne persönliche Daten. Prüfung: Test sucht nach Namen im Protokoll.
- [x] **6.4 Dokumentation.** README, Einrichtung, Wiederherstellung; veraltete Dateien ersetzen.
- [x] **6.5 Abnahme.** Ergebnis: [ABNAHME.md](../docs/ABNAHME.md). Jeden Punkt der SPEC prüfen und die App wirklich benutzen. Nach allen.
- [x] **6.6 Veröffentlichen.** App und Demo, nur mit deinem Okay; danach Kurztest online und beide Zugänge. Nach 6.5.
