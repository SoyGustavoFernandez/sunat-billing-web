import { AbstractControl, ValidationErrors } from '@angular/forms';

const WEIGHTS: readonly number[] = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Same rule as RucValidator of the API: eleven digits with the modulo 11 check digit. */
export function isValidRuc(ruc: string): boolean {
  if (!/^[0-9]{11}$/.test(ruc)) {
    return false;
  }

  const sum = WEIGHTS.reduce((total, weight, index) => total + Number(ruc[index]) * weight, 0);
  const check = (11 - (sum % 11)) % 10;
  return Number(ruc[10]) === check;
}

/** Empty values are left to the required validator. */
export function rucValidator(control: AbstractControl): ValidationErrors | null {
  const value: unknown = control.value;
  return typeof value !== 'string' || value === '' || isValidRuc(value) ? null : { ruc: true };
}
