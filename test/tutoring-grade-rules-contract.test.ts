import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('tutoring grade-rule deployment contract', () => {
  it('makes migration 017 self-contained and extends the support ticket enum', () => {
    const sql = read('sql-updates/017_tutoring_exception.sql');

    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS `is_coach`/i);
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS `tutoring_exception`/i);
    expect(sql.indexOf('`is_coach`')).toBeLessThan(sql.indexOf('`tutoring_exception`'));
    expect(sql).toMatch(/JSON_UNQUOTE\(JSON_EXTRACT\(`?settings`?, '\$\.is_coach'\)\)/i);
    expect(sql).toMatch(/MODIFY `?type`? ENUM\('bug',\s*'feature',\s*'support',\s*'exception'\)/i);
  });

  it('keeps the base schema support enum in sync', () => {
    const schema = read('sql/allinkl_schema.sql');

    expect(schema).toMatch(/ENUM\('bug',\s*'feature',\s*'support',\s*'exception'\)/i);
  });

  it('auto-migrates the support ticket enum before reading tickets', () => {
    const source = read('api/support.php');

    expect(source).toContain("SHOW COLUMNS FROM support_tickets LIKE 'type'");
    expect(source).toMatch(/MODIFY `?type`? ENUM\('bug','feature','support','exception'\)/i);
    expect(source.indexOf('SHOW COLUMNS FROM support_tickets')).toBeLessThan(
      source.indexOf("if ($method === 'GET')"),
    );
  });

  it('keeps auth working before migration 017 is imported', () => {
    const source = read('api/middleware.php');

    expect(source).toContain('0 AS tutoring_exception');
    expect(source).toContain('ADD COLUMN IF NOT EXISTS tutoring_exception');
  });

  it('applies the grade rule to staff as well and re-checks verification on conversion', () => {
    const source = read('api/ads.php');

    expect(source).toContain("if ($type === 'offer' && !fwg_can_offer_tutoring($user))");
    expect(source).toContain("if ($resultingType === 'offer' && $ad['type'] !== 'offer') {");
    expect(source).toContain('if (!fwg_can_offer_tutoring($user)) {');
    expect(source).not.toContain('!$isStaff && !fwg_can_offer_tutoring');
    expect(source).toContain("['code' => 'not_verified']");
  });

  it('does not trust user-writable settings for the coach badge', () => {
    const profiles = read('api/profiles.php');
    const ads = read('api/ads.php');

    expect(profiles).not.toContain("['settings']['is_coach']");
    expect(profiles).not.toContain("$settings['is_coach']");
    expect(ads).not.toContain("$userSettings['is_coach']");
  });

  it('resets verification after a self-service grade change and audits it', () => {
    const source = read('api/profiles.php');

    expect(source).toContain('grade_change_reverify');
    expect(source).toMatch(/`?is_verified`?\s*=\s*0/);
  });

  it('normalizes coach and exception booleans in the admin user list', () => {
    const source = read('api/admin.php');

    expect(source).toContain("$u['is_coach'] = !empty($u['is_coach']);");
    expect(source).toContain("$u['tutoring_exception'] = !empty($u['tutoring_exception']);");
  });

  it('reports when the exception was saved but the ticket could not be closed', () => {
    const source = read('src/pages/admin/AdminSupport.tsx');

    expect(source).toContain('const statusResult = await api.support.updateStatus');
    expect(source).toContain('statusResult.error');
    expect(source).toContain('Ticket');
    expect(source).toContain('nicht geschlossen');
  });

  it('only sends the exception field when an admin actually changed it', () => {
    const source = read('src/pages/admin/AdminUsers.tsx');

    expect(source).toContain('exceptionChanged');
    expect(source).toContain('...(exceptionChanged');
  });

  it('documents migration 017 and the new verification hint', () => {
    const sqlReadme = read('sql-updates/README.md');
    const mainReadme = read('README.md');
    const profile = read('src/pages/Profile.tsx');

    expect(sqlReadme).toContain('017_tutoring_exception.sql');
    expect(sqlReadme).toContain('001–017');
    expect(mainReadme).toContain('017_tutoring_exception.sql');
    expect(profile).toContain('Verifizierung');
    expect(profile).toContain('Klassenstufe');
  });
});
