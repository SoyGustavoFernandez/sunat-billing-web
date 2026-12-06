// Synthetic RUC numbers with a valid check digit, never the number of a real taxpayer
import { randomInt } from 'node:crypto';

const WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Check digit of the first ten digits of a RUC. */
export function rucCheckDigit(firstTen) {
  const sum = [...firstTen].reduce(
    (total, digit, index) => total + Number(digit) * WEIGHTS[index],
    0,
  );
  const digit = 11 - (sum % 11);
  return digit >= 10 ? digit - 10 : digit;
}

export function isValidRuc(ruc) {
  return /^\d{11}$/.test(ruc) && rucCheckDigit(ruc.slice(0, 10)) === Number(ruc[10]);
}

/** A valid RUC in the reserved range 20000xxxxxx, different from every value in `taken`. */
export function syntheticRuc(taken = []) {
  for (;;) {
    const body = `20000${String(randomInt(0, 100000)).padStart(5, '0')}`;
    const ruc = `${body}${rucCheckDigit(body)}`;
    // 20000000001 is the number the API repository already uses for its own samples
    if (ruc !== '20000000001' && !taken.includes(ruc)) {
      return ruc;
    }
  }
}
