import { Overview } from '../../core/api/models/overview.model';
import { acceptanceLabel, acceptanceTone, dashboardKpis } from './dashboard-kpis';

function overview(acceptanceRate: number | null): Overview {
  return {
    generatedAt: '2026-01-15T15:00:00Z',
    today: '2026-01-15',
    activeTenants: 3,
    issued: { today: 2, last7Days: 5, month: 9, total: 40 },
    byStatus: {
      pending: 0,
      sending: 0,
      accepted: 8,
      rejected: 1,
      error: 0,
      needsReview: 0,
      voiding: 0,
      voided: 0,
      observed: 0,
      queued: 0,
    },
    acceptanceRate,
    pendingVoidBatches: 0,
    failedWebhookDeliveries: 0,
    certificateAlerts: [],
    certificateAlertsTotal: 0,
    tenants: [],
    tenantsTotal: 0,
  };
}

describe('dashboard indicators', () => {
  it.each([
    [null, 'neutral'],
    [0, 'critical'],
    [0.8999, 'critical'],
    [0.9, 'warning'],
    [0.9799, 'warning'],
    [0.98, 'ok'],
    [1, 'ok'],
  ] as const)('acceptanceTone_Rate_PicksTheToneByThreshold %s', (rate, tone) => {
    expect(acceptanceTone(rate)).toBe(tone);
  });

  it('dashboardKpis_LowAcceptance_PaintsTheAcceptanceIndicatorCritical', () => {
    const kpi = dashboardKpis(overview(0.85)).find((item) => item.label === 'Aceptación SUNAT');

    expect(kpi?.tone).toBe('critical');
    expect(kpi?.value).toBe('85.0 %');
  });

  it('dashboardKpis_NoDecidedDocuments_ShowsADashAndNoColour', () => {
    const kpi = dashboardKpis(overview(null)).find((item) => item.label === 'Aceptación SUNAT');

    expect(kpi?.tone).toBe('neutral');
    expect(kpi?.value).toBe('—');
    expect(acceptanceLabel(null)).toBe('—');
  });
});
