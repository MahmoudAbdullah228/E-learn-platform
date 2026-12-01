export const defaultStudyTimezone = 'Africa/Cairo';

export function normalizeStudyTimezone(timezone) {
  if (typeof timezone !== 'string' || !/^[A-Za-z_][A-Za-z0-9_+/-]{0,99}$/.test(timezone)) return undefined;
  try {
    return new Intl.DateTimeFormat('en', { timeZone: timezone }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function dateInTimezone(now, timezone) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const { year, month, day } = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export function resolveStudyCalendar(streak, now, requestedTimezone) {
  const previousTimezone = streak?.timezone ?? defaultStudyTimezone;
  const nextTimezone = normalizeStudyTimezone(requestedTimezone) ?? previousTimezone;
  const previousToday = dateInTimezone(now, previousTimezone);
  const lastStudyDate = streak?.lastStudyDate ?? null;

  // Keep the counted day open in its original timezone to prevent timezone changes from earning extra days.
  if (nextTimezone === previousTimezone || lastStudyDate === previousToday) {
    return { timezone: previousTimezone, studyDate: previousToday, lastStudyDate };
  }

  const studyDate = dateInTimezone(now, nextTimezone);
  if (!lastStudyDate) return { timezone: nextTimezone, studyDate, lastStudyDate };
  if (streak.lastStudyAt) {
    return { timezone: nextTimezone, studyDate, lastStudyDate: dateInTimezone(streak.lastStudyAt, nextTimezone) };
  }

  // Earlier records have a date only. Preserve their elapsed calendar days during the first transition.
  const elapsed = Date.parse(previousToday) - Date.parse(lastStudyDate);
  const rebased = new Date(Date.parse(studyDate) - Math.max(0, elapsed));
  return { timezone: nextTimezone, studyDate, lastStudyDate: rebased.toISOString().slice(0, 10) };
}
