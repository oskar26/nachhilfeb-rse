export const EXCEPTION_REASON_MARKER = 'Warum ich eine Ausnahme brauche:';

const MIN_REASON_LENGTH = 10;

/**
 * Der Ausnahme-Dialog wird mit einem Gerüst vorausgefüllt. Dieses Gerüst
 * allein ist keine Begründung: Erst ein eigener Text nach dem Marker zählt.
 */
export function hasExceptionReason(description: string): boolean {
  const markerIndex = description.lastIndexOf(EXCEPTION_REASON_MARKER);
  const reason = markerIndex >= 0
    ? description.slice(markerIndex + EXCEPTION_REASON_MARKER.length)
    : description;

  return reason.replace(/\s+/g, ' ').trim().length >= MIN_REASON_LENGTH;
}
