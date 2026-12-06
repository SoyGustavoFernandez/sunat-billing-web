import { DocumentStatus, DocumentType, ErrorCategory } from './document.model';
import { PageQuery } from './page.model';

export type VoidStatus =
  'Pending' | 'Sending' | 'AwaitingTicket' | 'Accepted' | 'Rejected' | 'Error' | 'NeedsReview';

// RA voided documents communication, RC daily summary
export type VoidKind = 'RA' | 'RC';

export interface VoidFilters extends PageQuery {
  readonly tenantId?: string;
  readonly status?: VoidStatus;
  readonly kind?: VoidKind;
}

export interface VoidItem {
  readonly lineNumber: number;
  readonly documentId: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly documentStatus: DocumentStatus;
  readonly reason: string;
}

export interface VoidBatch {
  readonly id: string;
  readonly tenantId: string;
  readonly tenantRuc: string;
  readonly tenantLegalName: string;
  readonly externalId: string;
  readonly kind: VoidKind;
  readonly identifier: string;
  readonly issueDate: string;
  readonly referenceDate: string;
  readonly status: VoidStatus;
  readonly ticket: string | null;
  readonly sunatCode: string | null;
  readonly sunatDescription: string | null;
  readonly sunatNotes: readonly string[];
  readonly errorCategory: ErrorCategory | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly items: readonly VoidItem[];
}
