const FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Current calendar date in Lima as yyyy-MM-dd. */
export function todayInLima(now: Date = new Date()): string {
  return FORMATTER.format(now);
}
