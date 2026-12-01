<?php
// ==============================================================================
// FWG Nachhilfebörse - Auth & Middleware Helper
// ==============================================================================

require_once __DIR__ . '/jwt.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/response.php';
require_once __DIR__ . '/parental-consent.php';

function get_bearer_token(): ?string {
    $headers = null;
    if (isset($_SERVER['Authorization'])) {
        $headers = trim($_SERVER['Authorization']);
    } else if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $headers = trim($_SERVER['HTTP_AUTHORIZATION']);
    } else if (function_exists('apache_request_headers')) {
        $requestHeaders = apache_request_headers();
        $headers = $requestHeaders['Authorization'] ?? $requestHeaders['authorization'] ?? null;
    }

    if (!empty($headers) && preg_match('/Bearer\s(\S+)/', $headers, $matches)) {
        return $matches[1];
    }
    return null;
}

function get_auth_user(): ?array {
    $token = get_bearer_token();
    if (!$token) {
        return null;
    }

    $payload = JWT::verify($token);
    if (!$payload || empty($payload['sub'])) {
        return null;
    }

    // Zweckgebundene Tokens (z. B. purpose=reset_password) sind keine Sessions.
    if (!empty($payload['purpose'])) {
        return null;
    }

    $pdo = DB::getConnection();
    $authSql = '
        SELECT u.id, u.email, u.email_verified,
               p.first_name, p.last_name, p.display_name, p.role, p.grade_level, p.class_letter,
               p.is_verified, p.is_coach, p.tutoring_exception, p.is_banned, p.ban_type, p.ban_reason, p.banned_until,
               p.avatar_url, p.avatar_type, p.banner_color, p.onboarding_complete,
               p.birth_date, p.parental_consent_given
        FROM users u
        LEFT JOIN profiles p ON p.id = u.id
        WHERE u.id = ?
    ';
    try {
        $stmt = $pdo->prepare($authSql);
        $stmt->execute([$payload['sub']]);
        $user = $stmt->fetch();
    } catch (Exception $e) {
        // Deploy-Sicherheit: Vor dem Import von 017 fehlt die Spalte. Einmal
        // nachziehen; falls das nicht erlaubt ist, ohne die Spalte weiterlesen,
        // damit Login und bestehende Seiten nicht mit 500 ausfallen.
        error_log('Auth-Profilspalte tutoring_exception fehlt: ' . $e->getMessage());
        try {
            $pdo->exec('ALTER TABLE profiles ADD COLUMN IF NOT EXISTS tutoring_exception TINYINT(1) NOT NULL DEFAULT 0');
            $stmt = $pdo->prepare($authSql);
            $stmt->execute([$payload['sub']]);
            $user = $stmt->fetch();
        } catch (Exception $retryError) {
            $fallbackSql = str_replace('p.tutoring_exception', '0 AS tutoring_exception', $authSql);
            $stmt = $pdo->prepare($fallbackSql);
            $stmt->execute([$payload['sub']]);
            $user = $stmt->fetch();
        }
    }

    if (!$user) {
        return null;
    }

    // Prüfen, ob Nutzer temporär oder permanent gebannt ist
    if ($user['is_banned']) {
        if ($user['ban_type'] === 'temporary' && !empty($user['banned_until'])) {
            $bannedUntil = strtotime($user['banned_until']);
            if ($bannedUntil > time()) {
                json_error('Dein Konto ist vorübergehend gesperrt bis ' . date('d.m.Y H:i', $bannedUntil), 403, [
                    'is_banned' => true,
                    'ban_reason' => $user['ban_reason'],
                    'banned_until' => $user['banned_until']
                ]);
            } else {
                // Sperre ist abgelaufen: Status in DB zurücksetzen
                fwg_clear_expired_ban($pdo, $user['id']);
                $user['is_banned'] = 0;
            }
        } else {
            json_error('Dein Konto wurde dauerhaft gesperrt.', 403, [
                'is_banned' => true,
                'ban_reason' => $user['ban_reason']
            ]);
        }
    }

    // Unter 16: Ohne bestätigte Eltern-Einwilligung keine API-Nutzung.
    // Das schützt auch alte JWTs, die vor der U16-Umstellung ausgestellt wurden.
    $isUnder16 = false;
    if (!empty($user['birth_date'])) {
        try {
            $birth = new DateTimeImmutable((string)$user['birth_date']);
            $isUnder16 = $birth->diff(new DateTimeImmutable('today'))->y < 16;
        } catch (Exception $e) {
            error_log('U16-Prüfung: ungültiges Geburtsdatum: ' . $e->getMessage());
            $isUnder16 = true;
        }
    }
    if ($isUnder16) {
        $consentRow = null;
        $consentReadFailed = false;
        try {
            $consentStmt = $pdo->prepare('SELECT confirmed_at FROM parental_consents WHERE user_id = ? LIMIT 1');
            $consentStmt->execute([$user['id']]);
            $fetchedConsentRow = $consentStmt->fetch();
            $consentRow = $fetchedConsentRow === false ? null : $fetchedConsentRow;
        } catch (Exception $e) {
            error_log('U16-Prüfung: Elternbestätigung nicht lesbar: ' . $e->getMessage());
            // Lesefehler dürfen nicht wie "keine Zeile" (Bestandskonto) wirken.
            $consentReadFailed = true;
        }
        $parentalAllowed = !$consentReadFailed
            && fwg_parental_consent_allows($isUnder16, !empty($user['parental_consent_given']), $consentRow);
        if (!$parentalAllowed) {
            json_error('Ein Elternteil muss die Nutzung noch per E-Mail bestätigen. Bitte prüfe das E-Mail-Postfach deiner Eltern.', 403, [
                'code' => 'parental_consent_pending',
                'parental_consent_pending' => true
            ]);
        }
    }

    $user['is_coach'] = !empty($user['is_coach']);
    $user['tutoring_exception'] = !empty($user['tutoring_exception']);
    return $user;
}

/**
 * Darf dieses Konto neue Nachhilfe-Angebote erstellen?
 *
 * Regeln:
 * - SV-Ausnahme: immer erlaubt.
 * - Klasse 10–13 sowie EF/Q1/Q2: erlaubt.
 * - Klasse 8–9: nur als ausgebildeter Schülercoach (is_coach).
 * - Klasse 5–7: nicht erlaubt.
 * - Unbekannte Klassenstufe: nicht erlaubt.
 */
function fwg_can_offer_tutoring(array $user): bool {
    if (!empty($user['tutoring_exception'])) {
        return true;
    }

    $grade = strtoupper(trim((string)($user['grade_level'] ?? '')));
    $grade = (string)preg_replace('/[A-D]$/', '', $grade);

    if (in_array($grade, ['10', '11', '12', '13', 'EF', 'Q1', 'Q2'], true)) {
        return true;
    }

    return in_array($grade, ['8', '9'], true) && !empty($user['is_coach']);
}

// Setzt eine abgelaufene temporäre Sperre zurück. Gemeinsam genutzt vom
// Token-Pfad (get_auth_user) und vom Login (auth.php), damit die Reset-Logik
// nicht an zwei Stellen auseinanderdriftet.
function fwg_clear_expired_ban(PDO $pdo, string $userId): void {
    try {
        $pdo->prepare('UPDATE profiles SET is_banned = 0, ban_reason = NULL, banned_until = NULL WHERE id = ?')
            ->execute([$userId]);
    } catch (Exception $e) {
        error_log('Ban-Reset fehlgeschlagen: ' . $e->getMessage());
    }
}

function require_auth(): array {
    $user = get_auth_user();
    if (!$user) {
        json_error('Nicht autorisiert. Bitte melde dich an.', 401, ['code' => 'unauthorized']);
    }
    return $user;
}

function require_admin(): array {
    $user = require_auth();
    if ($user['role'] !== 'sv_admin') {
        json_error('Zugriff verweigert. Diese Aktion erfordert SV-Admin-Rechte.', 403, ['code' => 'forbidden']);
    }
    return $user;
}

// Zugriffsstufe (D5): Nur verifizierte Konten dürfen Feed/Anzeigen, Anfragen,
// Chat, Merkliste und Bewertungen nutzen. SV-/Coach-Admins bleiben rollout-sicher
// ausgenommen. Liefert JSON-`code` für den Client-Guard.
function require_verified(): array {
    $user = require_auth();
    if (in_array($user['role'], ['sv_admin', 'coach_admin'], true)) {
        return $user;
    }
    if (empty($user['is_verified'])) {
        json_error('Du musst dich erst verifizieren.', 403, ['code' => 'not_verified']);
    }
    return $user;
}

function require_coach_or_admin(): array {
    $user = require_auth();
    if ($user['role'] !== 'sv_admin' && $user['role'] !== 'coach_admin') {
        json_error('Zugriff verweigert. Diese Aktion erfordert SV-Admin- oder Schüler-Coaching-Rechte.', 403, ['code' => 'forbidden']);
    }
    return $user;
}

const FWG_FEED_SUBJECTS = [
    'deutsch', 'englisch', 'franzoesisch', 'kunst', 'griechisch', 'latein', 'musik', 'literatur', 'kultur',
    'geschichte', 'paedagogik', 'erdkunde', 'philosophie', 'sowi', 'wirtschaft_gesell', 'wirtschaft_politik',
    'biologie', 'chemie', 'informatik', 'mathematik', 'physik', 'blauer_planet', 'prakt_philosophie',
    'religion', 'sport',
];

function fwg_sanitize_feed_subjects($value): array {
    if (!is_array($value)) {
        return [];
    }
    $out = [];
    foreach ($value as $subject) {
        if (!is_string($subject)) {
            continue;
        }
        $clean = trim($subject);
        if ($clean === '' || !in_array($clean, FWG_FEED_SUBJECTS, true)) {
            continue;
        }
        if (!in_array($clean, $out, true)) {
            $out[] = $clean;
        }
        if (count($out) >= 25) {
            break;
        }
    }
    return $out;
}
