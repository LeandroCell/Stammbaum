# Impressum und Datenschutz

Stand: 2026-12-22. Das ist eine Einordnung zur Vorbereitung, keine Rechtsberatung. **Offen** heißt: muss Leandro entscheiden, im Zweifel mit fachlicher Auskunft.

## Öffentliche Demo (GitHub Pages)

| Thema | Einordnung | Ergebnis |
|---|---|---|
| Impressum nach § 5 DDG | Gilt für geschäftsmäßige, in der Regel gegen Entgelt angebotene Dienste. Die Demo kostet nichts und wirbt für nichts. Dient das Portfolio aber der Suche nach Aufträgen, kann das anders aussehen. | **Offen** |
| Name und Anschrift nach § 18 Abs. 1 MStV | Gilt für alle Angebote, die nicht nur persönlichen oder familiären Zwecken dienen. Ein öffentliches Portfolio geht wahrscheinlich darüber hinaus. | **Offen**, spricht eher für eine Angabe |
| Datenschutzerklärung (Art. 13 DSGVO) | Die Seite selbst erhebt nichts. GitHub verarbeitet beim Abruf aber die IP-Adresse. | **Offen**, eine kurze Erklärung ist die sichere Wahl |
| Einwilligung oder Cookie-Hinweis (§ 25 TDDDG) | Keine Cookies, kein Tracking. Im Browser gespeichert werden nur Helligkeit, Akzentfarbe und Glasstärke, und nur, wenn man sie selbst ändert. | Nach heutiger Einschätzung nicht nötig |
| Hochgeladene Dateien und Eingaben | Bleiben im Browser und verschwinden beim Neuladen. Die Seite kann technisch nichts versenden. | Unkritisch |
| Personen in der Demo | Alle erfunden, die Bilder sind für die Demo gezeichnet. | Unkritisch |

**Entschieden am 2026-12-22 von Leandro: Weg 2, ohne Angaben.** Die Demo enthält deshalb keine Links zu Impressum und Datenschutz. Die Einordnung in der Tabelle bleibt unverändert. Neu entscheiden, wenn das Portfolio der Suche nach Aufträgen dient. Zur Wahl standen:

1. **Beides verlinken** (sichere Wahl): Leandro nennt Name und ladungsfähige Anschrift oder die Adresse eines vorhandenen Impressums. Claude baut dann die Links ein.
2. **Ohne Angaben veröffentlichen:** möglich, das Risiko trägt Leandro.

## Private App (Vercel und Neon)

| Thema | Einordnung | Ergebnis |
|---|---|---|
| Impressum | Nur zwei Personen haben Zugang, der Zweck ist familiär. Öffentlich sichtbar ist allein die Anmeldeseite, Suchmaschinen sind ausgeschlossen. | Wahrscheinlich nicht nötig |
| DSGVO | Rein persönliche oder familiäre Tätigkeiten sind ausgenommen (Art. 2 Abs. 2 Buchst. c). Ob das auch gilt, wenn ein Freund mitarbeitet, der nicht zur Familie gehört, ist nicht eindeutig. | **Offen**, geringes Risiko, solange es bei zwei Personen bleibt |
| Lebende Verwandte | Auch ohne DSGVO bleibt das Persönlichkeitsrecht. Fotos lebender Personen nur mit deren Einverständnis hochladen und den Zugang nicht weitergeben. | Verhaltensregel |
| Vercel und Neon | Beide verarbeiten die Daten im Auftrag, die Datenbank und die Funktion liegen in Frankfurt. Vercel und Neon gehören zu US-Unternehmen. | **Offen**, falls die Ausnahme oben nicht greift: dann sind Verträge zur Auftragsverarbeitung nötig |
| Fehlerprotokoll | Enthält Zeit, Adresse und Fehlerart, keine Namen und keine Benutzer. Einträge über 90 Tage werden beim nächsten Fehler oder beim Ansehen mit `npm run errors` gelöscht. | Unkritisch |

Bekommen weitere Personen Zugang oder wird der Stammbaum öffentlich, gilt diese Einordnung nicht mehr.

## Lizenzen

Alle mitgelieferten Bibliotheken stehen unter MIT, ISC, BSD-3-Clause oder Unlicense. Die Lizenztexte liegen jedem Build als `lizenzen.md` bei. Der Code dieses Repos hat selbst keine Lizenz: Er ist öffentlich lesbar, darf aber ohne Erlaubnis nicht weiterverwendet werden.
