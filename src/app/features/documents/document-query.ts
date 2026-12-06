import { ParamMap, Params } from '@angular/router';
import { DocumentFilters } from '../../core/api/models/document.model';
import { DOCUMENT_STATUS_FILTERS, DOCUMENT_TYPES } from '../../shared/labels/document-labels';
import {
  dateValue,
  guidValue,
  oneOf,
  pageSizeValue,
  pageValue,
  positiveInteger,
} from '../../shared/routing/query-values';

export interface DocumentFilterForm {
  readonly tenantId: string;
  readonly documentType: string;
  readonly status: string;
  readonly series: string;
  readonly number: string;
  readonly fromDate: string;
  readonly toDate: string;
}

/** Filters that live in the address bar, none of them identifies a customer. */
export function readDocumentQuery(params: ParamMap): DocumentFilters {
  const series = params.get('series')?.toUpperCase();
  return {
    page: pageValue(params.get('page')),
    pageSize: pageSizeValue(params.get('pageSize')),
    tenantId: guidValue(params.get('tenantId')),
    documentType: oneOf(params.get('documentType'), DOCUMENT_TYPES),
    status: oneOf(params.get('status'), DOCUMENT_STATUS_FILTERS),
    series: series && /^[A-Z0-9]{1,4}$/.test(series) ? series : undefined,
    number: positiveInteger(params.get('number')),
    fromDate: dateValue(params.get('fromDate')),
    toDate: dateValue(params.get('toDate')),
  };
}

/** Query params of the form, empty values are left out. */
export function documentQueryParams(form: DocumentFilterForm, pageSize: number): Params {
  const entries = Object.entries({
    ...form,
    series: form.series.trim().toUpperCase(),
    number: form.number.trim(),
  }).filter(([, value]) => value !== '');

  return { ...Object.fromEntries(entries), page: 1, pageSize };
}

/** Message of the first filter the API would reject, empty when all of them are fine. */
export function documentFilterProblem(form: DocumentFilterForm): string {
  const series = form.series.trim();
  if (series !== '' && !/^[A-Za-z0-9]{1,4}$/.test(series)) {
    return 'La serie admite hasta 4 letras o números.';
  }

  const number = form.number.trim();
  if (number !== '' && positiveInteger(number) === undefined) {
    return 'El número debe ser un entero mayor que cero.';
  }

  if (form.fromDate !== '' && form.toDate !== '' && form.toDate < form.fromDate) {
    return 'La fecha final no puede ser anterior a la inicial.';
  }

  return '';
}
