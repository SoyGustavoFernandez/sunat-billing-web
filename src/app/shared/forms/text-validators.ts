import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

function textOf(control: AbstractControl): string {
  const value: unknown = control.value;
  return typeof value === 'string' ? value : '';
}

/** Required that also rejects a value made only of spaces. */
export function notBlank(control: AbstractControl): ValidationErrors | null {
  return textOf(control).trim() === '' ? { required: true } : null;
}

// SUNAT asks names for three characters or more, an empty optional value passes
export function nameLength(control: AbstractControl): ValidationErrors | null {
  const value = textOf(control).trim();
  return value !== '' && value.length < 3 ? { nameLength: true } : null;
}

export function digits(length: number): ValidatorFn {
  const pattern = new RegExp(`^[0-9]{${String(length)}}$`);
  return (control) => {
    const value = textOf(control);
    return value === '' || pattern.test(value) ? null : { digits: length };
  };
}

// Printable ASCII without spaces or backslashes, like the rule of the API for printed addresses
export function webUrl(schemes: readonly string[], maxLength: number): ValidatorFn {
  return (control) => {
    const value = textOf(control);
    if (value === '') {
      return null;
    }

    let url: URL | null;
    try {
      url = new URL(value);
    } catch {
      url = null;
    }

    const valid =
      url !== null &&
      value.length <= maxLength &&
      /^[\x21-\x5b\x5d-\x7e]+$/.test(value) &&
      /^[a-z]+:\/\/[^/?#@]+([/?#]|$)/i.test(value) &&
      schemes.includes(url.protocol);
    return valid ? null : { webUrl: schemes.includes('http:') ? 'http' : 'https' };
  };
}
