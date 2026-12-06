import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { ApiError } from '../../core/errors/api-error';
import { applyServerErrors } from './apply-server-errors';

function newForm() {
  return new FormGroup({
    address: new FormGroup({ ubigeo: new FormControl('') }),
    lines: new FormArray([new FormGroup({ quantity: new FormControl('') })]),
    customerNumber: new FormControl(''),
    password: new FormControl(''),
  });
}

describe('applyServerErrors', () => {
  it('applyServerErrors_ValidationProblem_MarksNestedFieldsAndReturnsTheRest', () => {
    const form = newForm();
    const error = new ApiError({
      status: 400,
      code: 'Request.Validation',
      fieldErrors: {
        'address.ubigeo': ['Tenant.Ubigeo.Invalid'],
        'lines[0].quantity': ['Document.Line.Quantity.Invalid'],
        'customer.documentNumber': ['Document.Customer.Invalid'],
        'unknown.field': ['Some.Code'],
      },
    });

    const unmatched = applyServerErrors(
      form,
      error,
      {},
      { 'customer.documentNumber': 'customerNumber' },
    );

    expect(form.get('address.ubigeo')?.hasError('server')).toBe(true);
    expect(form.get('lines.0.quantity')?.hasError('server')).toBe(true);
    expect(form.get('customerNumber')?.hasError('server')).toBe(true);
    expect(unmatched).toHaveLength(1);
    expect(unmatched[0]).toContain('unknown.field');
  });

  it('applyServerErrors_BusinessCode_MarksTheControlTiedToIt', () => {
    const form = newForm();
    const error = new ApiError({ status: 422, code: 'Tenant.Certificate.WrongPassword' });

    applyServerErrors(form, error, { 'Tenant.Certificate.WrongPassword': 'password' });

    expect(form.get('password')?.errors?.['server']).toBe(error.message);
  });
});
