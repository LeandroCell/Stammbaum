# 0002: Eigene Anmeldung mit Sitzungen in der Datenbank

Status: Accepted · Datum: 2026-12-19

## Kontext
Es gibt genau zwei Nutzer, keine Registrierung und keinen E-Mail-Versand. Ein einzelner Zugang muss sofort sperrbar sein. Der Prototyp hat ein gemeinsames Passwort und für alle denselben Cookie-Wert.

## Entscheidung
- Benutzername und Passwort, gehasht mit `scrypt` aus Node.js. Konten entstehen nur per Skript.
- Nach der Anmeldung erhält der Browser einen zufälligen Schlüssel als Cookie (`HttpOnly`, `Secure`, `SameSite=Strict`). Die Datenbank kennt nur dessen Hash.
- Eine Sitzung endet nach 30 Tagen, beim Abmelden, bei Sperrung und auf allen anderen Geräten bei einer Passwortänderung.
- Passwortwechsel und Sperre erhöhen eine Versionsnummer am Nutzer. Eine Sitzung gilt nur mit der aktuellen Nummer, deshalb überlebt auch eine gleichzeitig laufende Anmeldung den Wechsel nicht.
- Fehlversuche werden in der Datenbank gezählt, weil Server-Funktionen keinen gemeinsamen Arbeitsspeicher haben.

## Alternativen
- **Anmeldedienst (Clerk, Auth0):** mehr Funktionen, aber ein weiterer Anbieter mit persönlichen Daten für nur zwei Nutzer.
- **Signiertes Cookie ohne Datenbank (bisher):** lässt sich nicht einzeln sperren.

## Folgen
- Wir verantworten diesen Code selbst. `pruefer` prüft ihn sofort nach dem Bau.
- Vergessene Passwörter setzt Leandro per Skript zurück.
