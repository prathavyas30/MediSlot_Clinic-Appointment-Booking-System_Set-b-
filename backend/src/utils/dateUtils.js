const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a YYYY-MM-DD string or Date into a Date normalized to 00:00:00.000 UTC.
 * Rejects malformed strings and non-existent calendar dates (e.g., 2026-02-30).
 * Returns null if invalid.
 */
export function parseMidnightUTCDate(input) {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return null;
    }
    return new Date(
      Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate())
    );
  }

  if (typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();
  if (!DATE_ONLY_REGEX.test(trimmed)) {
    return null;
  }

  const [year, month, day] = trimmed.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return utcDate;
}

/**
 * Returns today's date normalized to 00:00:00.000 UTC.
 */
export function getTodayMidnightUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
