import { describe, expect, it } from 'vitest';

import {
  TUTORING_RULE_SHORT,
  getTutoringPermission,
  normalizeGrade,
} from '../src/lib/tutoring-permission';

describe('normalizeGrade', () => {
  it('strips class letters and normalizes case', () => {
    expect(normalizeGrade('5a')).toBe('5');
    expect(normalizeGrade(' ef ')).toBe('EF');
    expect(normalizeGrade('q2')).toBe('Q2');
  });

  it('returns null for empty values', () => {
    expect(normalizeGrade(null)).toBeNull();
    expect(normalizeGrade(undefined)).toBeNull();
    expect(normalizeGrade('')).toBeNull();
  });
});

describe('getTutoringPermission', () => {
  it('blocks grades 5 to 7', () => {
    for (const grade of ['5', '6', '7', '5a', '7d']) {
      const permission = getTutoringPermission({ grade_level: grade });

      expect(permission.canOffer).toBe(false);
      expect(permission.level).toBe('blocked');
      expect(permission.description).toContain('Klasse 10');
      expect(permission.description).toContain('Schülercoach');
    }
  });

  it('blocks grades 8 and 9 without coach status', () => {
    for (const grade of ['8', '9']) {
      const permission = getTutoringPermission({ grade_level: grade });

      expect(permission.canOffer).toBe(false);
      expect(permission.level).toBe('blocked');
      expect(permission.description).toContain('Schülercoach');
    }
  });

  it('allows grades 8 and 9 as a trained coach', () => {
    for (const grade of ['8', '9']) {
      const permission = getTutoringPermission({
        grade_level: grade,
        is_coach: true,
      });

      expect(permission.canOffer).toBe(true);
      expect(permission.level).toBe('coach');
    }
  });

  it('allows grade 10 and above', () => {
    for (const grade of ['10', '11', '12', '13', 'EF', 'ef', 'Q1', 'q2']) {
      const permission = getTutoringPermission({ grade_level: grade });

      expect(permission.canOffer).toBe(true);
      expect(permission.level).toBe('tutor');
    }
  });

  it('does not call grade 10 Oberstufe', () => {
    const permission = getTutoringPermission({ grade_level: '10' });

    expect(permission.description).toContain('Ab Klasse 10');
    expect(permission.description).not.toContain('Oberstufe');
  });

  it('lets an exception override every grade', () => {
    const permission = getTutoringPermission({
      grade_level: '5',
      tutoring_exception: true,
    });

    expect(permission.canOffer).toBe(true);
    expect(permission.level).toBe('exception');
  });

  it('treats missing or unknown grades as unknown', () => {
    for (const grade of [null, undefined, '', '5x']) {
      const permission = getTutoringPermission({ grade_level: grade });

      expect(permission.canOffer).toBe(false);
      expect(permission.level).toBe('unknown');
      expect(permission.description).toContain('Klassenstufe');
    }
  });

  it('handles a missing profile', () => {
    const permission = getTutoringPermission(null);

    expect(permission.canOffer).toBe(false);
    expect(permission.level).toBe('unknown');
  });

  it('exports one short shared rule', () => {
    expect(TUTORING_RULE_SHORT).toContain('Klasse 10');
    expect(TUTORING_RULE_SHORT).toContain('Schülercoach');
  });
});
