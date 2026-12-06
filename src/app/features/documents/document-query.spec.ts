import { convertToParamMap } from '@angular/router';
import {
  DocumentFilterForm,
  documentFilterProblem,
  documentQueryParams,
  readDocumentQuery,
} from './document-query';

const TENANT = '11111111-1111-1111-1111-111111111111';
const EMPTY_FORM: DocumentFilterForm = {
  tenantId: '',
  documentType: '',
  status: '',
  series: '',
  number: '',
  fromDate: '',
  toDate: '',
};

describe('document filters', () => {
  it('readDocumentQuery_ValidParams_CombinesEveryFilter', () => {
    const query = readDocumentQuery(
      convertToParamMap({
        page: '3',
        pageSize: '50',
        tenantId: TENANT,
        documentType: '07',
        status: 'Observed',
        series: 'fc01',
        number: '12',
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
      }),
    );

    expect(query).toEqual({
      page: 3,
      pageSize: 50,
      tenantId: TENANT,
      documentType: '07',
      status: 'Observed',
      series: 'FC01',
      number: 12,
      fromDate: '2026-01-01',
      toDate: '2026-01-31',
    });
  });

  it('readDocumentQuery_MalformedParams_IgnoresThem', () => {
    const query = readDocumentQuery(
      convertToParamMap({
        page: '-1',
        pageSize: '100000',
        tenantId: '../secret',
        documentType: '99',
        status: 'Anything',
        series: 'TOOLONG',
        number: '1e5',
        fromDate: '2026-02-30',
        toDate: 'yesterday',
        // Customer data never comes from the address bar
        customerDoc: '12345678',
        search: 'name',
      }),
    );

    expect(Object.values(query).filter((value) => value !== undefined)).toEqual([1, 20]);
    expect(query).not.toHaveProperty('customerDoc');
    expect(query).not.toHaveProperty('search');
  });

  it('documentQueryParams_PartialForm_LeavesEmptyValuesOutAndGoesToTheFirstPage', () => {
    const params = documentQueryParams({ ...EMPTY_FORM, status: 'Queued', series: ' f001 ' }, 50);

    expect(params).toEqual({ status: 'Queued', series: 'F001', page: 1, pageSize: 50 });
  });

  it.each([
    [{ series: 'F-01' }, 'serie'],
    [{ number: '0' }, 'número'],
    [{ fromDate: '2026-02-02', toDate: '2026-02-01' }, 'fecha final'],
  ])('documentFilterProblem_InvalidValue_ExplainsIt %o', (values, message) => {
    expect(documentFilterProblem({ ...EMPTY_FORM, ...values })).toContain(message);
  });

  it('documentFilterProblem_ValidForm_ReturnsNothing', () => {
    const form = { ...EMPTY_FORM, series: 'B001', number: '5', fromDate: '2026-01-01' };

    expect(documentFilterProblem(form)).toBe('');
  });
});
