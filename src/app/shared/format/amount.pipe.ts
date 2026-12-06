import { Pipe, PipeTransform } from '@angular/core';

const MONEY = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
// Unit values and quantities carry up to ten decimals
const PRECISE = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 10,
});

@Pipe({ name: 'amount' })
export class AmountPipe implements PipeTransform {
  transform(value: number | null | undefined, precision: 'money' | 'precise' = 'money'): string {
    if (value === null || value === undefined) {
      return '—';
    }

    return (precision === 'precise' ? PRECISE : MONEY).format(value);
  }
}
