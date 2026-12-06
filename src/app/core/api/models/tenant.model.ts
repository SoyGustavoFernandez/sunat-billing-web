import { StatusCounts } from './overview.model';
import { PageQuery } from './page.model';

export interface TenantQuery extends PageQuery {
  // Contained in RUC, legal name or trade name, 100 characters at most
  readonly search?: string;
}

export interface TenantListItem {
  readonly tenantId: string;
  readonly ruc: string;
  readonly legalName: string;
  readonly tradeName: string | null;
  readonly isActive: boolean;
  readonly certificateNotAfter: string | null;
  readonly certificateDaysRemaining: number | null;
  readonly consultationUrl: string | null;
  readonly documentCount: number;
  readonly createdAt: string;
}

export interface TenantAddress {
  readonly ubigeo: string;
  readonly department: string;
  readonly province: string;
  readonly district: string;
  readonly urbanization: string | null;
  readonly addressLine: string;
  readonly establishmentCode: string;
}

export interface TenantCertificate {
  readonly thumbprint: string;
  readonly subject: string;
  readonly notBefore: string;
  readonly notAfter: string;
  readonly daysRemaining: number;
  readonly isValid: boolean;
}

export interface TenantSolUser {
  readonly user: string;
  readonly updatedAt: string;
}

export interface TenantApiKey {
  readonly id: string;
  // Public part of the key, never the key itself
  readonly prefix: string;
  readonly createdAt: string;
  readonly expiresAt: string | null;
  readonly revokedAt: string | null;
  readonly isUsable: boolean;
}

export interface TenantCounters {
  readonly documents: number;
  readonly byStatus: StatusCounts;
  readonly voidBatches: number;
  readonly activeWebhooks: number;
  readonly failedWebhookDeliveries: number;
}

export interface TenantDetail {
  readonly tenantId: string;
  readonly ruc: string;
  readonly legalName: string;
  readonly tradeName: string | null;
  readonly isActive: boolean;
  readonly address: TenantAddress;
  readonly consultationUrl: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly certificate: TenantCertificate | null;
  readonly sol: TenantSolUser | null;
  // Newest first, 50 at most
  readonly apiKeys: readonly TenantApiKey[];
  readonly apiKeysTotal: number;
  readonly counters: TenantCounters;
}

/** Secrets travel only in requests: never keep them after the call. */
export interface CertificateUpload {
  readonly pfxBase64: string;
  readonly password: string;
}

export interface CertificateSummary {
  readonly thumbprint: string;
  readonly subject: string;
  readonly notAfter: string;
}

export interface SolCredentials {
  readonly user: string;
  readonly password: string;
}

export interface ConsultationUrl {
  readonly consultationUrl: string | null;
}

/** apiKey is returned only once: show it and forget it. */
export interface RotatedApiKey {
  readonly apiKey: string;
  readonly previousKeyExpiresAt: string;
}

export interface TenantAddressInput {
  readonly ubigeo: string;
  readonly department: string;
  readonly province: string;
  readonly district: string;
  readonly urbanization?: string | null;
  readonly addressLine: string;
  readonly establishmentCode?: string | null;
}

export interface RegisterTenantRequest {
  readonly ruc: string;
  readonly legalName: string;
  readonly tradeName?: string | null;
  readonly address: TenantAddressInput;
  readonly sol: SolCredentials;
  readonly certificate: CertificateUpload;
  readonly consultationUrl?: string | null;
}

/** apiKey is returned only once: show it and forget it. */
export interface RegisteredTenant {
  readonly tenantId: string;
  readonly ruc: string;
  readonly apiKey: string;
  readonly certificate: CertificateSummary;
  readonly createdAt: string;
}
