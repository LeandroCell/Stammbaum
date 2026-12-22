# 0003: Fotos und PDFs liegen in Postgres

Status: Accepted · Datum: 2026-12-19

## Kontext
Einige hundert Fotos und PDFs dürfen nur nach der Anmeldung abrufbar sein. Eine Anfrage an Vercel darf höchstens 4,5 MB groß sein.

## Entscheidung
Eigene Tabelle `files` mit Bild, Vorschaubild und Typ. Der Browser verkleinert Fotos vor dem Hochladen. Ausgeliefert wird über die App, nach Prüfung der Sitzung. Dateien ändern sich nie, deshalb darf der Browser sie dauerhaft privat zwischenspeichern. Beim Abmelden wird dieser Speicher geleert (`Clear-Site-Data`).

Der Baum enthält nur die Adresse `/api/files/<Kennung>`; eingebettete Dateien (`data:`) lehnt er ab. Der Server nimmt nur JPEG und PDF an und entscheidet nach dem Inhalt, nicht nach dem Namen. Fotos zeichnet der Browser neu, dadurch fallen Standort und andere versteckte Angaben weg. PDFs gibt es nur als Download.

Zwischen Server und Datenbank reisen die Dateien als Base64-Text: Rohdaten überträgt Neon als Hex-Text und damit doppelt so groß.

Aufgeräumt wird, wenn ein Stand gesichert wurde: Gelöscht wird, worauf weder der Baum noch ein älterer Stand verweist. Dateien werden schon vor dem Speichern der Person hochgeladen, deshalb bleiben unbenutzte 30 Tage erhalten. Löscht jemand alle älteren Stände, verschwinden Dateien, die nur dort vorkamen, sofort. Sie werden dabei in derselben Anweisung als freigegeben markiert (`is_released`); scheitert das Entfernen, holt es das nächste Aufräumen nach. Gesucht wird die Kennung im ganzen Text des Baums, damit auch ein Link mit vollständiger Adresse seine Datei schützt.

## Alternativen
- **Vercel Blob (privat):** für Dateien gemacht und im Gratis-Tarif enthalten (1 GB). Bedeutet aber einen zweiten Speicher, einen weiteren Zugangsschlüssel und Aufräumen über zwei Systeme hinweg. Wird eine Grenze überschritten, ist der Zugriff 30 Tage gesperrt.

## Folgen
- 500 Fotos belegen geschätzt 150 bis 200 MB von 1 GB.
- Neon erlaubt 5 GB Datenverkehr im Monat. Baum und Karten laden nur Vorschaubilder.
- Reicht der Platz nicht mehr, lässt sich der Speicher hinter der Datei-Adresse austauschen.
