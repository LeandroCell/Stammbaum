# 0006: Fehler stehen in einer eigenen Tabelle

Status: Accepted · Datum: 2026-12-22

## Kontext
Tritt bei einem der beiden Nutzer ein Fehler auf, erfährt Leandro das oft erst Stunden später. Das Protokoll von Vercel reicht im Gratis-Tarif nur kurz zurück. Abstürze im Browser erreichen den Server gar nicht. Ein Protokoll darf keine persönlichen Daten enthalten.

## Entscheidung
Der Server schreibt jeden unerwarteten Fehler in die Tabelle `error_log` und zusätzlich in das Protokoll von Vercel, falls die Datenbank selbst ausgefallen ist. Der Browser meldet Abstürze an `POST /api/errors`, nur mit Anmeldung und höchstens fünf je Seitenaufruf. `npm run errors` zeigt die Liste.

Gespeichert werden nur Zeit, Vorgangsnummer, Methode und Adressmuster (`GET /api/files/:id`, nicht die echte Adresse), Fehlerart, Fehlercode und die Stelle im gebauten Code. Fehlermeldungen fehlen absichtlich: Datenbanken zitieren darin die Eingaben. Jeder Wert muss einem festen Muster entsprechen, sonst wird er durch `unknown` ersetzt oder weggelassen. Einträge über 90 Tage werden beim nächsten Fehler oder beim Ansehen mit `npm run errors` gelöscht, es bleiben höchstens 500.

## Alternativen
- **Dienst wie Sentry:** zeigt mehr, wäre aber ein weiterer Empfänger von Daten und bräuchte eine Datenschutzprüfung.
- **Nur das Protokoll von Vercel:** ohne Aufwand, aber meist schon gelöscht, wenn jemand nachsieht.

## Folgen
- Die Muster schützen vor Versehen, nicht vor Absicht: Einer der beiden angemeldeten Nutzer könnte mit einer selbst gebauten Anfrage ein Wort wie `ErikaError` eintragen.
- Niemand wird benachrichtigt. Leandro muss selbst nachsehen, vor allem nach einer Veröffentlichung.
- Zeitüberschreitungen und zu große Anfragen beendet Vercel selbst, sie fehlen in der Tabelle.
- Die neue Tabelle braucht einmal `npm run db:setup`. Fehlt sie, arbeitet die App trotzdem, nur ohne dieses Protokoll.
