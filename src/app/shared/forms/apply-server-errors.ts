import { AbstractControl } from '@angular/forms';
import { ApiError } from '../../core/errors/api-error';
import { describeCode } from '../../core/errors/error-messages';

// Business errors that arrive in code, tied to the control the person has to fix
export type CodeFields = Readonly<Record<string, string>>;

function mark(control: AbstractControl, message: string): void {
  control.setErrors({ server: message });
  control.markAsTouched();
}

/** Puts the errors of the API on their controls, returns the messages that match none. */
export function applyServerErrors(
  form: AbstractControl,
  error: ApiError,
  codeFields: CodeFields = {},
  // Fields of the API whose control has another name
  fieldControls: Readonly<Record<string, string>> = {},
): string[] {
  const unmatched: string[] = [];
  for (const [field, codes] of Object.entries(error.fieldErrors)) {
    // The API names list entries as lines[0].quantity, forms use lines.0.quantity
    const control = form.get(fieldControls[field] ?? field.replace(/\[(\d+)\]/g, '.$1'));
    const message = codes.map(describeCode).join(' ');
    if (control === null) {
      unmatched.push(`${field}: ${message}`);
    } else {
      mark(control, message);
    }
  }

  const path = error.code === null ? undefined : codeFields[error.code];
  const control = path === undefined ? null : form.get(path);
  if (control !== null) {
    mark(control, error.message);
  }

  return unmatched;
}
