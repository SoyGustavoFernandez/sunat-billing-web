import { Params } from '@angular/router';
import { Overview } from '../../core/api/models/overview.model';

export interface Kpi {
  readonly label: string;
  readonly value: string;
  readonly detail?: string;
  readonly tone: 'neutral' | 'ok' | 'warning' | 'critical';
  readonly link?: string;
  readonly params?: Params;
}

// Below 90 % something is wrong, below 98 % it deserves a look
export function acceptanceTone(rate: number | null): Kpi['tone'] {
  if (rate === null) {
    return 'neutral';
  }

  if (rate < 0.9) {
    return 'critical';
  }

  return rate < 0.98 ? 'warning' : 'ok';
}

export function acceptanceLabel(rate: number | null): string {
  return rate === null ? '—' : `${(rate * 100).toFixed(1)} %`;
}

/** Indicators of the overview, each one leading to the screen that explains it. */
export function dashboardKpis(overview: Overview): readonly Kpi[] {
  const { issued, byStatus, today } = overview;
  const monthStart = `${today.slice(0, 8)}01`;
  const expired = overview.certificateAlerts.some((alert) => alert.isExpired);

  return [
    {
      label: 'Empresas activas',
      value: String(overview.activeTenants),
      tone: 'neutral',
      link: '/tenants',
    },
    {
      label: 'Emitidos hoy',
      value: String(issued.today),
      tone: 'neutral',
      link: '/documents',
      params: { fromDate: today, toDate: today },
    },
    {
      label: 'Emitidos en el mes',
      value: String(issued.month),
      tone: 'neutral',
      link: '/documents',
      params: { fromDate: monthStart, toDate: today },
    },
    {
      label: 'Aceptación SUNAT',
      value: acceptanceLabel(overview.acceptanceRate),
      detail: `${String(byStatus.rejected)} rechazados`,
      tone: acceptanceTone(overview.acceptanceRate),
    },
    {
      label: 'En cola',
      value: String(byStatus.queued),
      tone: 'neutral',
      link: '/documents',
      params: { status: 'Queued' },
    },
    {
      label: 'En error',
      value: String(byStatus.error),
      detail: `${String(byStatus.needsReview)} por revisar`,
      tone: byStatus.error > 0 ? 'critical' : 'ok',
      link: '/documents',
      params: { status: 'Error' },
    },
    {
      label: 'Certificados por vencer (<30 días) o vencidos',
      value: String(overview.certificateAlertsTotal),
      tone: expired ? 'critical' : overview.certificateAlertsTotal > 0 ? 'warning' : 'ok',
    },
    {
      label: 'Webhooks fallidos',
      value: String(overview.failedWebhookDeliveries),
      tone: overview.failedWebhookDeliveries > 0 ? 'critical' : 'ok',
      link: '/webhooks',
      params: { tab: 'deliveries', status: 'Failed' },
    },
  ];
}
