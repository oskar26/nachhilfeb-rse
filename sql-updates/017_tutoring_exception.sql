-- ==============================================================================
-- 017: Ausnahme für Nachhilfe-Angebote
-- ==============================================================================
-- In phpMyAdmin (SQL-Tab) ausführen. Die Datei ist für MariaDB geschrieben und
-- kann mehrfach ausgeführt werden (ADD COLUMN IF NOT EXISTS).
--
-- tutoring_exception = 1 erlaubt Schüler:innen der Klassen 5–9, trotz der
-- regulären Altersgrenze Nachhilfe-Angebote zu erstellen. Das Feld darf nur
-- der SV-Admin setzen; jede Änderung wird im Audit-Log protokolliert.
-- ==============================================================================

ALTER TABLE `profiles`
    ADD COLUMN IF NOT EXISTS `tutoring_exception` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_coach`;
