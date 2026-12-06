import { AbstractControl, ValidationErrors } from '@angular/forms';

function lengthOf(error: unknown): number {
  return (error as { requiredLength: number }).requiredLength;
}

function message(errors: ValidationErrors): string {
  if (typeof errors['server'] === 'string') {
    return errors['server'];
  }

  if (errors['required']) {
    return 'Completa este campo.';
  }

  if (errors['ruc']) {
    return 'El RUC debe tener 11 dígitos y un dígito verificador válido.';
  }

  if (errors['maxlength']) {
    return `Usa como máximo ${String(lengthOf(errors['maxlength']))} caracteres.`;
  }

  if (errors['nameLength']) {
    return 'Escribe al menos 3 caracteres.';
  }

  if (errors['digits']) {
    return `Escribe exactamente ${String(errors['digits'])} dígitos.`;
  }

  if (errors['webUrl']) {
    return errors['webUrl'] === 'http'
      ? 'Escribe una URL completa (https o http), sin espacios ni usuario.'
      : 'Escribe una URL https completa, sin espacios ni usuario.';
  }

  if (errors['min']) {
    return 'El valor debe ser mayor que cero.';
  }

  return errors['pattern'] ? 'El formato no es válido.' : 'El valor no es válido.';
}

/** Message of an invalid control once it was touched or the form submitted, empty otherwise. */
export function controlError(control: AbstractControl | null, submitted: boolean): string {
  if (!control?.errors || !(submitted || control.touched || control.errors['server'])) {
    return '';
  }

  return message(control.errors);
}
