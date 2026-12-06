import { PageQuery } from './page.model';
import { VoidKind, VoidStatus } from './void.model';

// 01 invoice, 03 receipt, 07 credit note, 08 debit note
export type DocumentType = '01' | '03' | '07' | '08';

export type DocumentStatus =
  'Pending' | 'Sending' | 'Accepted' | 'Rejected' | 'Error' | 'NeedsReview' | 'Voiding' | 'Voided';

// Observed and Queued are derived filters that overlap with the stored statuses
export type DocumentStatusFilter = DocumentStatus | 'Observed' | 'Queued';

export type ErrorCategory = 'Credentials' | 'Content' | 'Expired' | 'Internal';

export type TaxType = 'taxed' | 'exempt' | 'unaffected' | 'free';

export type PdfFormat = 'a4' | 'ticket80' | 'ticket58';

export interface DocumentFilters extends PageQuery {
  readonly tenantId?: string;
  readonly documentType?: DocumentType;
  readonly status?: DocumentStatusFilter;
  readonly series?: string;
  readonly number?: number;
  readonly customerDoc?: string;
  // yyyy-MM-dd, both inclusive
  readonly fromDate?: string;
  readonly toDate?: string;
  readonly search?: string;
}

export interface DocumentListItem {
  readonly id: string;
  readonly tenantId: string;
  readonly tenantRuc: string;
  readonly tenantLegalName: string;
  readonly externalId: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly issueDate: string;
  readonly currency: string;
  readonly customerDocType: string;
  readonly customerDocNumber: string;
  readonly customerName: string;
  readonly igvAmount: number;
  readonly totalAmount: number;
  readonly status: DocumentStatus;
  readonly observed: boolean;
  readonly sunatCode: string | null;
  readonly sunatDescription: string | null;
  readonly errorCategory: ErrorCategory | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DocumentIssuer {
  readonly tenantId: string;
  readonly ruc: string;
  readonly legalName: string;
  readonly tradeName: string | null;
  readonly isActive: boolean;
  readonly ubigeo: string;
  readonly department: string;
  readonly province: string;
  readonly district: string;
  readonly urbanization: string | null;
  readonly addressLine: string;
}

export interface DocumentBranch {
  readonly name: string | null;
  readonly address: string | null;
  readonly addressTypeCode: string;
}

export interface DocumentCustomer {
  readonly documentType: string;
  readonly documentNumber: string;
  readonly name: string;
  readonly address: string | null;
}

export interface DocumentLine {
  readonly lineNumber: number;
  readonly code: string | null;
  readonly sunatProductCode: string | null;
  readonly description: string;
  readonly unitCode: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly discount: number;
  readonly taxType: TaxType;
  readonly affectationCode: string;
  readonly unitValue: number;
  readonly referenceUnitPrice: number;
  readonly base: number;
  readonly igv: number;
  readonly total: number;
}

export interface Installment {
  readonly amount: number;
  readonly dueDate: string;
}

export interface DocumentNote {
  readonly affectedDocumentType: string;
  readonly affectedSeries: string;
  readonly affectedNumber: number;
  readonly reasonCode: string;
  readonly reason: string;
}

export interface DocumentTotals {
  readonly taxableAmount: number;
  readonly exemptAmount: number;
  readonly unaffectedAmount: number;
  readonly freeAmount: number;
  readonly igvAmount: number;
  readonly totalAmount: number;
}

export interface SunatAnswer {
  readonly responseCode: string | null;
  readonly description: string | null;
  readonly notes: readonly string[];
}

export interface DocumentProblem {
  readonly code: string;
  readonly message: string;
}

export interface DocumentWarning {
  readonly code: string;
  readonly message: string;
}

export interface SubmissionLog {
  readonly id: number;
  // sendBill or adminRetry
  readonly operation: string;
  readonly attemptNumber: number;
  readonly startedAt: string;
  readonly durationMs: number;
  readonly httpStatus: number | null;
  // Kind of SUNAT reply (Cdr, Ticket, Processing, Fault, Unreachable) or Requeued
  readonly outcome: string;
  readonly sunatCode: string | null;
  readonly message: string | null;
}

export interface AffectedDocument {
  readonly id: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly status: DocumentStatus;
}

export interface RelatedNote {
  readonly id: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly issueDate: string;
  readonly status: DocumentStatus;
  readonly totalAmount: number;
  readonly reasonCode: string | null;
}

export interface DocumentVoidBatch {
  readonly id: string;
  readonly kind: VoidKind;
  readonly identifier: string;
  readonly status: VoidStatus;
  readonly ticket: string | null;
  readonly sunatCode: string | null;
  readonly sunatDescription: string | null;
  readonly reason: string;
  readonly createdAt: string;
}

/** Paths relative to the API, they need the platform key so they cannot be used as plain links. */
export interface DocumentLinks {
  readonly self: string;
  readonly xml: string;
  readonly cdr: string | null;
  readonly pdf: string;
}

export interface DocumentDetail {
  readonly id: string;
  readonly tenantId: string;
  readonly externalId: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly issueDate: string;
  readonly issueTime: string;
  readonly currency: string;
  readonly status: DocumentStatus;
  readonly observed: boolean;
  readonly issuer: DocumentIssuer;
  readonly branch: DocumentBranch;
  readonly customer: DocumentCustomer;
  readonly pricesIncludeIgv: boolean;
  readonly igvRate: number;
  readonly lines: readonly DocumentLine[];
  readonly installments: readonly Installment[];
  readonly note: DocumentNote | null;
  readonly totals: DocumentTotals;
  readonly digestValue: string;
  readonly qrContent: string;
  readonly sunat: SunatAnswer | null;
  readonly errorCategory: ErrorCategory | null;
  readonly error: DocumentProblem | null;
  readonly warnings: readonly DocumentWarning[];
  readonly attemptCount: number;
  readonly nextAttemptAt: string | null;
  readonly hasUnknownOutcome: boolean;
  readonly acceptedAt: string | null;
  // Capped lists: a total greater than the length means the list is truncated
  readonly submissionLogs: readonly SubmissionLog[];
  readonly submissionLogsTotal: number;
  readonly affectedDocument: AffectedDocument | null;
  readonly relatedNotes: readonly RelatedNote[];
  readonly relatedNotesTotal: number;
  readonly voidBatches: readonly DocumentVoidBatch[];
  readonly voidBatchesTotal: number;
  readonly links: DocumentLinks;
  readonly canRetry: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RetryResult {
  readonly documentId: string;
  readonly status: DocumentStatus;
  readonly nextAttemptAt: string;
}
