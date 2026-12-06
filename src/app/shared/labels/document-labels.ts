import {
  DocumentStatus,
  DocumentStatusFilter,
  DocumentType,
  ErrorCategory,
} from '../../core/api/models/document.model';

export const DOCUMENT_TYPES: readonly DocumentType[] = ['01', '03', '07', '08'];

export const DOCUMENT_TYPE_LABELS: Readonly<Record<DocumentType, string>> = {
  '01': 'Factura',
  '03': 'Boleta',
  '07': 'Nota de crédito',
  '08': 'Nota de débito',
};

export const DOCUMENT_STATUS_FILTERS: readonly DocumentStatusFilter[] = [
  'Pending',
  'Sending',
  'Queued',
  'Accepted',
  'Observed',
  'Rejected',
  'Error',
  'NeedsReview',
  'Voiding',
  'Voided',
];

export const DOCUMENT_STATUS_LABELS: Readonly<Record<DocumentStatusFilter, string>> = {
  Pending: 'Pendiente',
  Sending: 'Enviando',
  Queued: 'En cola',
  Accepted: 'Aceptado',
  Observed: 'Observado',
  Rejected: 'Rechazado',
  Error: 'Error',
  NeedsReview: 'Por revisar',
  Voiding: 'En baja',
  Voided: 'Anulado',
};

export const DOCUMENT_STATUS_BADGES: Readonly<Record<DocumentStatus, string>> = {
  Pending: 'badge--info',
  Sending: 'badge--info',
  Accepted: 'badge--success',
  Rejected: 'badge--critical',
  Error: 'badge--critical',
  NeedsReview: 'badge--warning',
  Voiding: 'badge--info',
  Voided: 'badge--neutral',
};

export const ERROR_CATEGORY_LABELS: Readonly<Record<ErrorCategory, string>> = {
  Credentials: 'Credenciales',
  Content: 'Contenido',
  Expired: 'Plazo vencido',
  Internal: 'Interno',
};

export const TAX_TYPE_LABELS: Readonly<Record<string, string>> = {
  taxed: 'Gravado',
  exempt: 'Exonerado',
  unaffected: 'Inafecto',
  free: 'Gratuito',
};

const CUSTOMER_DOCUMENT_LABELS: Readonly<Record<string, string>> = {
  '-': 'Varios',
  '0': 'Sin RUC',
  '1': 'DNI',
  '4': 'Carné de extranjería',
  '6': 'RUC',
  '7': 'Pasaporte',
};

export function customerDocumentLabel(type: string): string {
  return CUSTOMER_DOCUMENT_LABELS[type] ?? type;
}
