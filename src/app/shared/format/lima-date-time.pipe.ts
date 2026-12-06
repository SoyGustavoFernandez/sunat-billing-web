import { Pipe, PipeTransform } from '@angular/core';

const FORMATTER = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** UTC instant of the API shown as dd/MM/yyyy HH:mm:ss in Lima. */
export function formatLimaDateTime(instant: string | null | undefined): string {
  const date = instant ? new Date(instant) : null;
  if (date === null || Number.isNaN(date.getTime())) {
    return '—';
  }

  const parts = Object.fromEntries(
    FORMATTER.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const day = `${parts['day'] ?? ''}/${parts['month'] ?? ''}/${parts['year'] ?? ''}`;
  return `${day} ${parts['hour'] ?? ''}:${parts['minute'] ?? ''}:${parts['second'] ?? ''}`;
}

@Pipe({ name: 'limaDateTime' })
export class LimaDateTimePipe implements PipeTransform {
  transform(instant: string | null | undefined): string {
    return formatLimaDateTime(instant);
  }
}
