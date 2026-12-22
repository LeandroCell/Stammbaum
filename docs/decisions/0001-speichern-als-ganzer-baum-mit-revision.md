# 0001: Der Baum wird als Ganzes gespeichert, mit Revisionsnummer

Status: Accepted · Datum: 2026-12-19

## Kontext
Zwei Personen bearbeiten denselben Baum. Keine Änderung darf still verloren gehen, und ältere Stände müssen wiederherstellbar sein. Der Prototyp löscht bei jedem Speichern alle Zeilen und schreibt sie neu, ohne zu prüfen, ob jemand anders inzwischen gespeichert hat.

## Entscheidung
Der Baum liegt als ein JSON-Dokument in der Tabelle `tree_state` mit einer fortlaufenden Revision. Speichern gelingt nur, wenn die mitgeschickte Revision noch aktuell ist; sonst antwortet der Server mit 409 und dem neuen Stand. Prüfen, Sichern und Schreiben geschehen in einer einzigen Datenbankanweisung.

Jede Änderung ist im Browser eine reine Funktion `Baum → Baum`. Nach einem Konflikt lässt sie sich deshalb auf den neuen Stand anwenden, wenn der Nutzer das möchte. Sie enthält nur, was wirklich geändert wurde: einzelne Felder, Vater und Mutter getrennt und einzelne Einträge von Bildern, Quellen und Dokumenten. Passt eine Änderung nicht mehr, nennt der Konfliktdialog sie mit Grund und übernimmt die übrigen.

Der Browser prüft jede Änderung vorher mit denselben Regeln wie der Server (`src/domain/treeSchema.ts`). Jeder Import vergibt neue Kennungen, weil die Nummern in GEDCOM-Dateien (I1, I2, …) in jeder Datei jemand anderen bezeichnen.

Ältere Stände liegen in `tree_snapshots`. Gesichert wird vor jedem Import und jeder Wiederherstellung, außerdem beim Speichern, wenn der Benutzer wechselt oder die letzte Sicherung älter als 15 Minuten ist. 50 Stände bleiben. Jeder Stand trägt Datum und Benutzer seiner eigenen letzten Änderung. Wer schreibt, sperrt immer zuerst `tree_state` und danach erst Sicherungen, damit sich zwei Vorgänge nicht gegenseitig blockieren.

## Alternativen
- **Tabellen je Person und Familie (bisher):** besser für Datenbankabfragen, die wir nicht brauchen. Sichern, Wiederherstellen und Konflikterkennung würden deutlich aufwendiger.
- **Ein Endpunkt je Änderung:** kleinere Anfragen, aber die Beziehungsregeln müssten im Browser und auf dem Server doppelt bestehen.

## Folgen
- 1.000 Personen ergeben geschätzt unter 1,5 MB je Anfrage. Ein Test misst das; Grenze sind 4,5 MB.
- Fotos dürfen nicht im Baum liegen, siehe 0003.
- Gelöschte Personen bleiben bis zu 50 Stände lang in den Sicherungen enthalten.
