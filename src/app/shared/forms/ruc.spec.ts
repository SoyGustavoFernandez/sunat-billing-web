import { FormControl } from '@angular/forms';
import { isValidRuc, rucValidator } from './ruc';

describe('RUC validation', () => {
  // Public numbers of the tax office and of a well known company, plus a check digit of zero
  it.each(['20131312955', '20100070970', '10000000006'])(
    'isValidRuc_CorrectCheckDigit_Accepts %s',
    (ruc) => {
      expect(isValidRuc(ruc)).toBe(true);
    },
  );

  it.each([
    '20131312954',
    '2013131295',
    '201313129555',
    '2013131295A',
    ' 20131312955',
    '２０１３１３１２９５５',
  ])('isValidRuc_WrongDigitOrShape_Rejects %s', (ruc) => {
    expect(isValidRuc(ruc)).toBe(false);
  });

  it('rucValidator_EmptyValue_LeavesItToRequired', () => {
    expect(rucValidator(new FormControl(''))).toBeNull();
    expect(rucValidator(new FormControl('20131312954'))).toEqual({ ruc: true });
  });
});
