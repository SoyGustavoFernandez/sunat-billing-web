import { DeliveryStatus, WebhookEvent } from '../../core/api/models/webhook.model';

export const WEBHOOK_EVENTS: readonly { readonly value: WebhookEvent; readonly label: string }[] = [
  { value: 'document.accepted', label: 'Comprobante aceptado' },
  { value: 'document.rejected', label: 'Comprobante rechazado' },
  { value: 'document.error', label: 'Comprobante en error' },
  { value: 'document.needs_review', label: 'Comprobante por revisar' },
  { value: 'document.voided', label: 'Comprobante anulado' },
  { value: 'void.rejected', label: 'Baja rechazada' },
];

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = ['Pending', 'Delivered', 'Failed'];

export const DELIVERY_STATUS_LABELS: Readonly<Record<DeliveryStatus, string>> = {
  Pending: 'Pendiente',
  Delivered: 'Entregado',
  Failed: 'Fallido',
};

export const DELIVERY_STATUS_BADGES: Readonly<Record<DeliveryStatus, string>> = {
  Pending: 'badge--warning',
  Delivered: 'badge--success',
  Failed: 'badge--critical',
};
