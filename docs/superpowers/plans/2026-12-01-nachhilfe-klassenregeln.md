# Nachhilfe-Klassenregeln Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nur Schüler:innen ab Klasse 10 oder ausgebildete Schülercoaches ab Klasse 8 dürfen neue Nachhilfe-Angebote erstellen; der SV-Admin kann Ausnahmen erteilen.

**Architecture:** Eine zentrale Frontend-Berechtigungsfunktion steuert alle UI-Einstiegspunkte. Dieselben Regeln werden serverseitig in `api/ads.php` durchgesetzt. Ausnahmen laufen über ein neues Support-Ticket und ein Profilfeld, das nur der SV-Admin setzen darf.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind, PHP/MySQL, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-nachhilfe-klassenregeln-design.md`

## Global Constraints

- Klasse 5–7: keine neuen Angebote; Gesuche bleiben erlaubt.
- Klasse 8–9: Angebote nur mit `is_coach === true`.
- Klasse 10/11/12/13/EF/Q1/Q2: Angebote erlaubt.
- `tutoring_exception === true`: Angebote immer erlaubt.
- Bestehende Angebote bleiben aktiv und bearbeitbar; Umwandlung `search` → `offer` braucht eine Berechtigung.
- Ausnahmen nur durch `sv_admin`.
- Keine neue Seite; Hinweise kompakt, mit Schloss und einem Kontaktweg.
- Texte deutsch, verständlich, ohne lange Regelwerke.
- Bestehende „Nachwuchsangebot“-Logik nicht entfernen.

---

### Task 1: Zentrale Berechtigungslogik

**Files:**
- Create: `src/lib/tutoring-permission.ts`
- Test: `test/tutoring-permission.test.ts`

**Interfaces:**
- Produces:
  - `type TutoringPermissionLevel = 'blocked' | 'coach' | 'tutor' | 'exception' | 'unknown'`
  - `interface TutoringPermission { canOffer: boolean; level: TutoringPermissionLevel; title: string; description: string; shortLabel: string }`
  - `normalizeGrade(grade?: string | null): string | null`
  - `getTutoringPermission(profile?: { grade_level?: string | null; is_coach?: boolean; tutoring_exception?: boolean } | null): TutoringPermission`
  - `TUTORING_RULE_SHORT: string`

- [ ] **Step 1: Schreibe den fehlschlagenden Test**

Testfälle:
- `5`, `6`, `7`, `5a`, `7d` → `canOffer false`, `level 'blocked'`
- `8`, `9` ohne Coach → `false`, `level 'blocked'`, Beschreibung enthält „Schülercoach“
- `8`/`9` mit `is_coach: true` → `true`, `level 'coach'`
- `10`, `11`, `12`, `13`, `EF`, `ef`, `Q1`, `q2` → `true`, `level 'tutor'`
- `tutoring_exception: true` bei `5` → `true`, `level 'exception'`
- `null`, `''`, `'5x'` → `false`, `level 'unknown'`
- `normalizeGrade('5a') === '5'`, `normalizeGrade(' ef ') === 'EF'`

- [ ] **Step 2: Test fehlschlagen lassen**

Run: `npx vitest run test/tutoring-permission.test.ts`  
Expected: FAIL, Modul nicht gefunden.

- [ ] **Step 3: Implementiere `src/lib/tutoring-permission.ts`**

Regeln exakt wie in Global Constraints. Kopien:
- 5–7: Titel „Noch nicht freigeschaltet“, Beschreibung nennt Klasse 10 und Schülercoach ab 8 sowie die Ausnahme.
- 8–9 ohne Coach: Titel „Nur als Schülercoach möglich“, Beschreibung nennt Coaching-AG und Ausnahme.
- 10+: Titel „Du darfst Nachhilfe anbieten“, kurze Bestätigung.
- Exception: Titel „Ausnahme freigeschaltet“, Hinweis auf SV-Freigabe.
- Unknown: Titel „Klassenstufe fehlt“, Aufforderung, das Profil zu ergänzen.
- `TUTORING_RULE_SHORT = 'Ab Klasse 10 oder als ausgebildeter Schülercoach ab Klasse 8.'`

- [ ] **Step 4: Test bestehen lassen**

Run: `npx vitest run test/tutoring-permission.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/tutoring-permission.ts test/tutoring-permission.test.ts
git commit -m "feat: add tutoring permission rules"
```

### Task 2: Hinweis-Komponente und Support-Typ „Ausnahme“

**Files:**
- Create: `src/components/OfferPermissionNotice.tsx`
- Modify: `src/components/SupportModal.tsx`
- Modify: `src/lib/api.ts` (nur Typen, falls nötig)

**Interfaces:**
- Consumes: `TutoringPermission` aus Task 1.
- Produces: `<OfferPermissionNotice permission={permission} variant="card" | "inline" />`, öffnet selbst den Support mit vorausgefülltem Ausnahme-Ticket.

- [ ] **Step 1: Erweitere `SupportModal`**

- `TicketType` um `'exception'` ergänzen.
- Props `initialTitle?: string` und `initialDescription?: string`.
- Beim Öffnen Titel/Beschreibung setzen; beim Schließen zurücksetzen.
- Menüpunkt „Ausnahme anfragen“ mit `Award`-Icon und kurzem Text.
- Formular-Copy für `exception`: Titel „Ausnahme für Nachhilfe-Angebot“, Beschreibung nennt Klassenstufe/Coach-Status und warum die Ausnahme gebraucht wird.
- Typ-Label/Icon im Chat ergänzen.

- [ ] **Step 2: Erstelle `OfferPermissionNotice`**

Kompakte Karte/Inline-Hinweis mit Schloss, `permission.title`, `permission.description`, Kurzregel und Button „Ausnahme anfragen“. Der Button öffnet `SupportModal` mit `initialType="exception"`, `initialTitle="Ausnahme für Nachhilfe-Angebot"` und vorausgefüllter Beschreibung. Bei `level === 'exception'` keinen Anfrage-Button zeigen. Bei `level === 'unknown'` stattdessen Link zum Profil anbieten.

- [ ] **Step 3: Prüfen**

Run: `npx tsc -b --noEmit`  
Expected: keine Typfehler.

- [ ] **Step 4: Commit**

```bash
git add src/components/SupportModal.tsx src/components/OfferPermissionNotice.tsx
git commit -m "feat: add tutoring exception notice and support type"
```

### Task 3: CreateAd sperren

**Files:**
- Modify: `src/pages/CreateAd.tsx`

**Interfaces:**
- Consumes: `getTutoringPermission`, `OfferPermissionNotice`.
- Produces: gesperrte Angebots-Kachel, erzwungenes Gesuch für neue gesperrte Nutzer, Submit-Guard.

- [ ] **Step 1: Berechtigung laden**

In `CreateAd` aus dem geladenen `profile` `const permission = getTutoringPermission(profile)` berechnen. `isEditingExistingOffer = Boolean(editingId && editAd?.type === 'offer')` ergänzen; dafür die geladene Anzeige prüfen.

- [ ] **Step 2: Typ-Auswahl**

Für neue Nutzer ohne `permission.canOffer`:
- `formData.type` auf `'search'` setzen.
- Angebots-Kachel `disabled`, `aria-disabled`, gedämpft, Schloss, erklärender Text.
- Gesuch-Kachel bleibt aktiv.
- `OfferPermissionNotice` unter den Kacheln anzeigen.
- Bestehende Angebote (`isEditingExistingOffer`) bleiben voll bearbeitbar; dort nur ein dezenter Bestandsschutz-Hinweis.

- [ ] **Step 3: Submit-Guard**

In `handleSubmit` vor dem Payload:
```ts
if (formData.type === 'offer' && !permission.canOffer && !isEditingExistingOffer) {
  toast.error('Für neue Angebote fehlt die Berechtigung.');
  setCurrentStep(0);
  return;
}
```

- [ ] **Step 4: Prüfen**

Run: `npx tsc -b --noEmit`  
Expected: keine Typfehler.

- [ ] **Step 5: Commit**

```bash
git add src/pages/CreateAd.tsx
git commit -m "feat: gate tutoring offers in create ad"
```

### Task 4: Navigation, Profil und Landing

**Files:**
- Modify: `src/components/Layout.tsx`
- Modify: `src/pages/Profile.tsx`
- Modify: `src/pages/Landing.tsx`
- Modify: `src/pages/PublicProfile.tsx`

**Interfaces:**
- Consumes: `getTutoringPermission`, `OfferPermissionNotice`.

- [ ] **Step 1: Layout**

`const permission = getTutoringPermission(profile)`. Bei `!permission.canOffer`:
- Desktop- und Mobile-Eintrag „Neue Anzeige“ gedämpft und mit Schloss.
- Navigation bleibt aktiv, damit CreateAd die Regel erklärt.
- `title`/`aria-label` mit Kurzregel.

- [ ] **Step 2: Profile**

- Lokalen Profil-State um `tutoring_exception` ergänzen und beim Laden aus `authProfile`/API übernehmen.
- Coach-Badge-Text auf „Schülercoach (Coaching-AG)“ ändern.
- Im Angebotsbereich bei Sperre den Button durch `OfferPermissionNotice` ersetzen; bei erlaubter Berechtigung Button behalten.
- Bei Ausnahme einen kleinen Badge „Ausnahme freigeschaltet“ zeigen.

- [ ] **Step 3: Landing**

- `permission` aus `profile` berechnen.
- Auf der Angebotskarte für angemeldete gesperrte Nutzer einen Schloss-Hinweis und CTA „Voraussetzungen ansehen“ statt „Anzeige erstellen“ zeigen; Link bleibt `/create-ad`.
- Für nicht angemeldete Nutzer und berechtigte Nutzer CTA unverändert.

- [ ] **Step 4: PublicProfile**

Coach-Badge-Text auf „Schülercoach (Coaching-AG)“ korrigieren.

- [ ] **Step 5: Prüfen**

Run: `npx tsc -b --noEmit`  
Expected: keine Typfehler.

- [ ] **Step 6: Commit**

```bash
git add src/components/Layout.tsx src/pages/Profile.tsx src/pages/Landing.tsx src/pages/PublicProfile.tsx
git commit -m "feat: show tutoring rules across navigation and profile"
```

### Task 5: Backend-Regeln und Datenfeld

**Files:**
- Create: `sql-updates/017_tutoring_exception.sql`
- Modify: `api/middleware.php`
- Modify: `api/profiles.php`
- Modify: `api/ads.php`
- Modify: `api/support.php`
- Modify: `src/lib/types.ts`

**Interfaces:**
- Produces: `fwg_can_offer_tutoring(array $user): bool`, Profilfeld `tutoring_exception`, Support-Typ `exception`.

- [ ] **Step 1: Migration**

```sql
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS tutoring_exception TINYINT(1) NOT NULL DEFAULT 0;
```

- [ ] **Step 2: Middleware**

- `p.tutoring_exception` in Auth-SELECT.
- Bool normalisieren.
- `fwg_can_offer_tutoring()` implementieren: Exception zuerst, dann Grade-Normalisierung, 5–7 false, 8–9 nur `is_coach`, 10/EF/Q1/Q2 true, sonst false.

- [ ] **Step 3: Profiles API**

- Auto-Migration ergänzen.
- GET single: Bool normalisieren; für Nicht-Owner/Nicht-SV ausblenden.
- PUT: `tutoring_exception` nur für `sv_admin`; Audit `tutoring_exception_grant`/`tutoring_exception_revoke`; Rückgabe normalisieren.

- [ ] **Step 4: Ads API**

- POST: nach Typvalidierung `if ($type === 'offer' && !fwg_can_offer_tutoring($user))` → 403 mit Code `tutoring_not_allowed` und verständlicher Meldung.
- PUT/PATCH: `type` mitselektieren; wenn resultierender Typ `offer` und bisheriger Typ nicht `offer` und keine Berechtigung → 403. Bestehende Angebote bleiben bearbeitbar.

- [ ] **Step 5: Support API**

- Ticket-SELECTs um `p.grade_level`, `p.is_coach`, `p.tutoring_exception` ergänzen und bools normalisieren.
- POST-Whitelist um `'exception'` erweitern.

- [ ] **Step 6: Types**

`tutoring_exception?: boolean` in `Database.profiles.Row`, `Insert`, `Update` ergänzen.

- [ ] **Step 7: Prüfen**

Run: `php -l api/middleware.php && php -l api/profiles.php && php -l api/ads.php && php -l api/support.php`  
Expected: „No syntax errors detected“ für alle Dateien.

- [ ] **Step 8: Commit**

```bash
git add sql-updates/017_tutoring_exception.sql api/middleware.php api/profiles.php api/ads.php api/support.php src/lib/types.ts
git commit -m "feat: enforce tutoring rules in api"
```

### Task 6: SV-Admin-Oberflächen

**Files:**
- Modify: `src/pages/admin/AdminSupport.tsx`
- Modify: `src/pages/admin/AdminUsers.tsx`

**Interfaces:**
- Consumes: Support-Ticket-Felder `user_grade`, `user_is_coach`, `user_tutoring_exception`; `api.profiles.update`.
- Produces: Ausnahme erteilen/entziehen, Filter „Ausnahmen“, manueller Schalter.

- [ ] **Step 1: AdminSupport**

- Ticket-Typ um `exception` und Nutzerfelder erweitern.
- Filteroption „Ausnahmen“.
- Bei Ausnahme-Tickets Entscheidungskarte anzeigen: Klassenstufe, Coach-Status, aktueller Ausnahme-Status, Buttons „Ausnahme erteilen“ / „Ausnahme entziehen“.
- Handler: `api.profiles.update({ tutoring_exception: true/false }, ticket.user_id)`, danach optional Ticket auf `resolved`, Toast und Refresh.
- Ladezustand und Fehlerbehandlung.

- [ ] **Step 2: AdminUsers**

- Profil-Interface um `is_coach`, `tutoring_exception` ergänzen.
- Beim Speichern `tutoring_exception` mitsenden.
- Im Bearbeiten-Dialog Switch/Checkbox „Ausnahme für Nachhilfe-Angebote“ mit kurzem Hinweis ergänzen.

- [ ] **Step 3: Prüfen**

Run: `npx tsc -b --noEmit`  
Expected: keine Typfehler.

- [ ] **Step 4: Commit**

```bash
git add src/pages/admin/AdminSupport.tsx src/pages/admin/AdminUsers.tsx
git commit -m "feat: let sv admins grant tutoring exceptions"
```

### Task 7: Gesamtprüfung

- [ ] **Step 1: Alle Tests**

Run: `npm run test`  
Expected: alle Tests bestehen.

- [ ] **Step 2: Lint**

Run: `npm run lint`  
Expected: keine Fehler.

- [ ] **Step 3: Build**

Run: `npm run build`  
Expected: erfolgreicher Build.

- [ ] **Step 4: Abschluss-Commit**

```bash
git add -A
git commit -m "chore: verify tutoring grade rules"
```
