import { VoidKind, VoidStatus } from '../../core/api/models/void.model';

export const VOID_KINDS: readonly VoidKind[] = ['RA', 'RC'];

export const VOID_KIND_LABELS: Readonly<Record<VoidKind, string>> = {
  RA: 'Comunicación de baja',
  RC: 'Resumen diario',
};

export const VOID_STATUSES: readonly VoidStatus[] = [
  'Pending',
  'Sending',
  'AwaitingTicket',
  'Accepted',
  'Rejected',
  'Error',
  'NeedsReview',
];

export const VOID_STATUS_LABELS: Readonly<Record<VoidStatus, string>> = {
  Pending: 'Pendiente',
  Sending: 'Enviando',
  AwaitingTicket: 'Esperando ticket',
  Accepted: 'Aceptado',
  Rejected: 'Rechazado',
  Error: 'Error',
  NeedsReview: 'Por revisar',
};

export const VOID_STATUS_BADGES: Readonly<Record<VoidStatus, string>> = {
  Pending: 'badge--info',
  Sending: 'badge--info',
  AwaitingTicket: 'badge--info',
  Accepted: 'badge--success',
  Rejected: 'badge--critical',
  Error: 'badge--critical',
  NeedsReview: 'badge--warning',
};
