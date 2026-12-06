export interface CertificateState {
  readonly badge: 'badge--success' | 'badge--warning' | 'badge--critical';
  readonly label: string;
}

export interface CertificateFacts {
  // Null when the company has no active certificate
  readonly daysRemaining: number | null;
  // Detail screens report isValid, alerts report isExpired
  readonly isValid?: boolean;
  readonly isExpired?: boolean;
}

export const CERTIFICATE_WARNING_DAYS = 30;

function remaining(days: number): string {
  if (days === 0) {
    return 'Vence hoy';
  }

  return days === 1 ? 'Vence en 1 día' : `Vence en ${String(days)} días`;
}

/** Red, amber or green, following what the contract says about each property. */
export function certificateState(facts: CertificateFacts): CertificateState {
  const { daysRemaining, isValid, isExpired } = facts;
  if (daysRemaining === null) {
    return { badge: 'badge--critical', label: 'Sin certificado' };
  }

  // The list has no flag, there a negative number is the documented sign of an expired one
  const expired = isExpired ?? daysRemaining < 0;
  if (expired) {
    return { badge: 'badge--critical', label: 'Vencido' };
  }

  if (isValid === false) {
    return { badge: 'badge--critical', label: 'No vigente' };
  }

  return daysRemaining < CERTIFICATE_WARNING_DAYS
    ? { badge: 'badge--warning', label: remaining(daysRemaining) }
    : { badge: 'badge--success', label: `Vigente (${String(daysRemaining)} días)` };
}
