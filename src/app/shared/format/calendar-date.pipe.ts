import { Pipe, PipeTransform } from '@angular/core';

/** Calendar date of the API (already in Lima), reordered without any time zone conversion. */
@Pipe({ name: 'calendarDate' })
export class CalendarDatePipe implements PipeTransform {
  transform(date: string | null | undefined): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
  }
}
