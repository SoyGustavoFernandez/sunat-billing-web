/** Documents of any status counted by issue date in Lima. */
export interface IssuedCounts {
  readonly today: number;
  readonly last7Days: number;
  readonly month: number;
  readonly total: number;
}

/** observed and queued are derived and overlap with the other counters: never add them up. */
export interface StatusCounts {
  readonly pending: number;
  readonly sending: number;
  readonly accepted: number;
  readonly rejected: number;
  readonly error: number;
  readonly needsReview: number;
  readonly voiding: number;
  readonly voided: number;
  readonly observed: number;
  readonly queued: number;
}

export interface CertificateAlert {
  readonly tenantId: string;
  readonly ruc: string;
  readonly legalName: string;
  readonly notAfter: string;
  // Negative once expired: use isExpired instead of the sign
  readonly daysRemaining: number;
  readonly isExpired: boolean;
}

export interface TenantOverview {
  readonly tenantId: string;
  readonly ruc: string;
  readonly legalName: string;
  readonly isActive: boolean;
  readonly issued: IssuedCounts;
  readonly byStatus: StatusCounts;
  // From 0 to 1, null while SUNAT has not decided on any document
  readonly acceptanceRate: number | null;
  readonly pendingVoidBatches: number;
  readonly failedWebhookDeliveries: number;
}

/** certificateAlerts and tenants are capped at 100, their totals tell when they are truncated. */
export interface Overview {
  readonly generatedAt: string;
  readonly today: string;
  readonly activeTenants: number;
  readonly issued: IssuedCounts;
  readonly byStatus: StatusCounts;
  readonly acceptanceRate: number | null;
  readonly pendingVoidBatches: number;
  readonly failedWebhookDeliveries: number;
  readonly certificateAlerts: readonly CertificateAlert[];
  readonly certificateAlertsTotal: number;
  readonly tenants: readonly TenantOverview[];
  readonly tenantsTotal: number;
}
