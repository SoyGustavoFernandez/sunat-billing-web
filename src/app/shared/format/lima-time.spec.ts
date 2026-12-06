import { formatLimaDateTime } from './lima-date-time.pipe';
import { todayInLima } from './today-in-lima';

describe('Lima time', () => {
  it('formatLimaDateTime_InstantAfterUtcMidnight_ShowsThePreviousDayInLima', () => {
    expect(formatLimaDateTime('2026-12-06T03:00:00Z')).toBe('05/12/2026 22:00:00');
  });

  it('formatLimaDateTime_InstantBeforeLimaMidnight_KeepsTheDayAndSeconds', () => {
    expect(formatLimaDateTime('2026-12-06T04:59:59Z')).toBe('05/12/2026 23:59:59');
    expect(formatLimaDateTime('2026-12-06T05:00:00Z')).toBe('06/12/2026 00:00:00');
  });

  it.each([null, undefined, '', 'not a date'])(
    'formatLimaDateTime_NoInstant_ShowsADash %s',
    (value) => {
      expect(formatLimaDateTime(value)).toBe('—');
    },
  );

  it('todayInLima_ShortlyAfterUtcMidnight_IsStillYesterdayInLima', () => {
    expect(todayInLima(new Date('2026-12-06T03:00:00Z'))).toBe('2026-12-05');
  });

  it('todayInLima_AfterLimaMidnight_IsTheNewDay', () => {
    expect(todayInLima(new Date('2026-12-06T05:00:00Z'))).toBe('2026-12-06');
  });

  it('todayInLima_ForcedMonthEnd_UsesTheLimaCalendar', () => {
    expect(todayInLima(new Date('2026-03-01T04:59:59Z'))).toBe('2026-02-28');
  });
});
