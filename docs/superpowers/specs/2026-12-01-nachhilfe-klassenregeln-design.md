# Nachhilfe-Klassenregeln – Design

**Datum:** 2026-12-01  
**Status:** Vom Nutzer freigegeben („ok dann setze um“)

## Ziel

Die Nachhilfebörse soll die schulische Regel abbilden, wer eigenständig Nachhilfe anbieten darf:

- **Klasse 5–7:** dürfen keine Angebote erstellen, aber weiterhin Gesuche („Ich suche Nachhilfe“).
- **Klasse 8–9:** dürfen Angebote nur als ausgebildete Schülercoaches der Coaching-AG (`is_coach`) erstellen.
- **Klasse 10, 11, 12, 13, EF, Q1, Q2:** dürfen eigenständig Angebote erstellen.
- **Ausnahme:** Der SV-Admin kann einzelnen Schüler:innen das Anbieten freischalten. Die Freischaltung wird im Profil gespeichert und im Audit-Log protokolliert.
- **Bestandsschutz:** Bereits aktive Angebote bleiben aktiv und dürfen weiter bearbeitet werden. Die Regel greift für neue Angebote und für die Umwandlung eines Gesuchs in ein Angebot.

## Nutzererlebnis

Die Regel soll transparent sein, aber die Oberfläche nicht überladen:

1. Gesperrte Bereiche werden ausgegraut und mit einem Schloss gekennzeichnet.
2. Beim Hover auf dem Desktop und beim Tippen auf dem Smartphone erscheint eine kurze, klare Erklärung.
3. Die Erklärung unterscheidet zwischen Klasse 5–7, Klasse 8–9 ohne Coach-Status und fehlender Klassenstufe.
4. Ein einziger, klarer Kontaktweg führt zur Ausnahme-Anfrage: „Ausnahme anfragen“ öffnet den Support mit vorausgefülltem Ticket.
5. Der SV-Admin sieht Ausnahme-Tickets im SV-Panel, erkennt Klassenstufe und Coach-Status und kann die Ausnahme direkt erteilen oder entziehen.

## Betroffene Oberflächen

- `CreateAd`: Angebots-Kachel gesperrt, Gesuch weiter möglich; Hinweis mit Ausnahme-Button.
- Navigation (`Layout`): „Neue Anzeige“ bleibt erreichbar, erhält bei gesperrten Nutzern ein Schloss und gedämpfte Darstellung.
- `Profile`: Angebotsbereich zeigt bei Sperre den Hinweis statt eines irreführenden Buttons; Ausnahme-Status sichtbar.
- `Landing`: Angebotskarte erhält einen kurzen Regelhinweis für angemeldete gesperrte Nutzer.
- `SupportModal`: neuer Ticket-Typ „Ausnahme“, vorausgefüllte Felder.
- SV-Panel (`AdminSupport`): Ausnahme-Entscheidungskarte mit Kontext und Aktionen.
- `AdminUsers`: manueller Ausnahme-Schalter als Fallback.
- Coach-Badge-Texte werden korrigiert: „Schülercoach (Coaching-AG)“ statt „Schüler-Coach (5./6. Klasse)“.

## Technische Leitlinien

- Zentrale Frontend-Logik in `src/lib/tutoring-permission.ts`, damit alle Einstiegspunkte dieselbe Entscheidung treffen.
- Serverseitige Durchsetzung in `api/ads.php` für POST und PUT/PATCH, damit die Regel nicht durch direkte API-Aufrufe umgangen werden kann.
- Neues Profilfeld `tutoring_exception TINYINT(1) NOT NULL DEFAULT 0`; Migration `sql-updates/017_tutoring_exception.sql`, zusätzlich Auto-Migration in `api/profiles.php`.
- Ausnahme-Tickets laufen über den bestehenden Support; keine neue Antragsseite.
- Bestehende Tests und die vorhandene „Nachwuchsangebot“-Logik für alte Angebote bleiben unverändert.

## Nicht-Ziele

- Keine Zahlungen, Buchungen oder neue Plattform.
- Keine automatische Deaktivierung bestehender Angebote.
- Kein Rollenwechsel und keine Änderung der Coaching-AG selbst.
- Keine WordPress-Änderungen.

## Erfolgskriterien

- Ein 5.-Klässler kann kein neues Angebot anlegen, aber ein Gesuch.
- Ein 8.-Klässler ohne Coach-Status sieht eine verständliche Sperre und kann eine Ausnahme anfragen.
- Ein 8.-Klässler mit Coach-Status kann ein Angebot anlegen.
- Eine Ausnahme, die im SV-Panel erteilt wird, erlaubt das Anlegen sofort nach Profil-Aktualisierung.
- Die API lehnt neue Angebote ohne Berechtigung mit `403` und `tutoring_not_allowed` ab.
- Tests, Lint und Build laufen durch.
