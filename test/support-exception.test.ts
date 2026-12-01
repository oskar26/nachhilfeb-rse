import { describe, expect, it } from 'vitest';

import { EXCEPTION_REASON_MARKER, hasExceptionReason } from '../src/lib/support-exception';

const prefilledTemplate = [
  'Klassenstufe: 7',
  'Coaching-AG: nein',
  'Regel: Ab Klasse 10 oder als ausgebildeter Schülercoach ab Klasse 8.',
  '',
  EXCEPTION_REASON_MARKER,
].join('\n');

describe('hasExceptionReason', () => {
  it('rejects the prefilled template without a reason', () => {
    expect(hasExceptionReason(prefilledTemplate)).toBe(false);
  });

  it('rejects a very short reason after the marker', () => {
    expect(hasExceptionReason(`${prefilledTemplate}\nweil`)).toBe(false);
  });

  it('accepts a substantive reason after the marker', () => {
    expect(
      hasExceptionReason(
        `${prefilledTemplate}\nIch helfe meiner Nachbarin regelmäßig in Mathe und möchte das offiziell anbieten.`,
      ),
    ).toBe(true);
  });

  it('accepts a standalone substantive description', () => {
    expect(
      hasExceptionReason('Ich bin sehr gut in Mathe und möchte jüngeren Schülern helfen.'),
    ).toBe(true);
  });
});
