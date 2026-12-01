-- ==============================================================================
-- 017: Ausnahme für Nachhilfe-Angebote
-- ==============================================================================
-- In phpMyAdmin (SQL-Tab) ausführen. Die Datei ist für MariaDB geschrieben und
-- kann mehrfach ausgeführt werden.
--
-- tutoring_exception = 1 erlaubt Schüler:innen der Klassen 5–9 sowie bei
-- fehlender oder unklarer Klassenstufe, trotz der regulären Altersgrenze
-- Nachhilfe-Angebote zu erstellen. Das Feld darf nur der SV-Admin setzen;
-- jede Änderung wird im Audit-Log protokolliert.
--
-- Diese Migration ist absichtlich selbstständig: Sie legt auch is_coach an,
-- falls eine ältere Datenbank nur mit den Migrationen 001–016 aufgebaut wurde.
-- ==============================================================================

-- Coach-Spalte aus älteren Datenbanken nachziehen.
ALTER TABLE `profiles`
    ADD COLUMN IF NOT EXISTS `is_coach` TINYINT(1) NOT NULL DEFAULT 0;

-- Ausnahme-Spalte anlegen.
ALTER TABLE `profiles`
    ADD COLUMN IF NOT EXISTS `tutoring_exception` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_coach`;

-- Frühere Coach-Markierungen lagen teilweise nur in settings.is_coach.
-- Einmalig in die echte Spalte übernehmen, damit Auth, Filter und Badge
-- dieselbe Quelle verwenden. Die settings bleiben unverändert.
UPDATE `profiles`
SET `is_coach` = 1
WHERE `is_coach` = 0
  AND `settings` IS NOT NULL
  AND LOWER(JSON_UNQUOTE(JSON_EXTRACT(`settings`, '$.is_coach'))) IN ('true', '1');

-- Support-Tickets brauchen den neuen Typ "exception". Ohne diese Erweiterung
-- lehnt MySQL den Insert ab bzw. speichert einen leeren String.
ALTER TABLE `support_tickets`
    MODIFY `type` ENUM('bug', 'feature', 'support', 'exception') NOT NULL DEFAULT 'support';
