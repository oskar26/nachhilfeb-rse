export type TutoringPermissionLevel =
  | 'blocked'
  | 'coach'
  | 'tutor'
  | 'exception'
  | 'unknown';

export interface TutoringPermission {
  canOffer: boolean;
  level: TutoringPermissionLevel;
  title: string;
  description: string;
  shortLabel: string;
}

export const TUTORING_RULE_SHORT =
  'Ab Klasse 10 oder als ausgebildeter Schülercoach ab Klasse 8.';

const TUTOR_GRADES = new Set(['10', '11', '12', '13', 'EF', 'Q1', 'Q2']);

export function normalizeGrade(grade?: string | null): string | null {
  if (!grade) return null;

  const normalized = grade.trim().toUpperCase();
  if (!normalized) return null;

  return normalized.replace(/[A-D]$/, '');
}

function permission(
  canOffer: boolean,
  level: TutoringPermissionLevel,
  title: string,
  description: string,
  shortLabel: string,
): TutoringPermission {
  return { canOffer, level, title, description, shortLabel };
}

export function getTutoringPermission(
  profile?: {
    grade_level?: string | null;
    is_coach?: boolean;
    tutoring_exception?: boolean;
  } | null,
): TutoringPermission {
  if (profile?.tutoring_exception) {
    return permission(
      true,
      'exception',
      'Ausnahme freigeschaltet',
      'Das SV-Team hat dir eine Ausnahme freigeschaltet. Du darfst Nachhilfe anbieten.',
      'Ausnahme',
    );
  }

  const grade = normalizeGrade(profile?.grade_level);
  if (!grade) {
    return permission(
      false,
      'unknown',
      'Klassenstufe fehlt',
      'Trage zuerst deine Klassenstufe im Profil ein. Danach zeigen wir dir die passende Regel.',
      'Unbekannt',
    );
  }

  if (TUTOR_GRADES.has(grade)) {
    return permission(
      true,
      'tutor',
      'Du darfst Nachhilfe anbieten',
      'Du bist in der Oberstufe und darfst eigenständig Nachhilfe anbieten.',
      'Freigeschaltet',
    );
  }

  if (grade === '8' || grade === '9') {
    if (profile?.is_coach) {
      return permission(
        true,
        'coach',
        'Du darfst als Schülercoach anbieten',
        'Du bist als Schülercoach der Coaching-AG ausgebildet und darfst Nachhilfe anbieten.',
        'Schülercoach',
      );
    }

    return permission(
      false,
      'blocked',
      'Nur als Schülercoach möglich',
      'Angebote sind ab Klasse 8 nur als ausgebildeter Schülercoach der Coaching-AG möglich. Wenn du eine Ausnahme brauchst, frag das SV-Team.',
      'Gesperrt',
    );
  }

  if (grade === '5' || grade === '6' || grade === '7') {
    return permission(
      false,
      'blocked',
      'Noch nicht freigeschaltet',
      'Ab Klasse 10 kannst du selbst Nachhilfe anbieten. In Klasse 8 und 9 geht das als ausgebildeter Schülercoach der Coaching-AG. Wenn du eine Ausnahme brauchst, frag das SV-Team.',
      'Gesperrt',
    );
  }

  return permission(
    false,
    'unknown',
    'Klassenstufe unklar',
    'Deine Klassenstufe konnte nicht erkannt werden. Bitte ergänze sie im Profil oder frag das SV-Team.',
    'Unbekannt',
  );
}
