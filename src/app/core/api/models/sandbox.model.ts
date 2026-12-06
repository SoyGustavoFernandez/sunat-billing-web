import {
  DocumentLinks,
  DocumentProblem,
  DocumentStatus,
  DocumentTotals,
  DocumentType,
  DocumentWarning,
  Installment,
  SunatAnswer,
  TaxType,
} from './document.model';

export interface SandboxCustomer {
  readonly documentType: string;
  readonly documentNumber: string;
  readonly name: string;
  readonly address?: string | null;
}

export interface SandboxLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly code?: string | null;
  readonly sunatProductCode?: string | null;
  readonly unitCode?: string | null;
  readonly discount?: number | null;
  readonly taxType?: TaxType | null;
  readonly affectationCode?: string | null;
}

export interface SandboxPaymentTerms {
  readonly type: 'cash' | 'credit';
  readonly installments?: readonly Installment[] | null;
}

export interface SandboxBranch {
  readonly name: string;
  readonly address?: string | null;
  readonly establishmentCode?: string | null;
}

/** The API rejects unknown properties, so send only the ones declared here. */
export interface SandboxInvoiceRequest {
  readonly externalId: string;
  readonly documentType: '01' | '03';
  readonly series: string;
  readonly issueDate: string;
  readonly pricesIncludeIgv: boolean;
  readonly lines: readonly SandboxLine[];
  // Mandatory for invoices (01), optional for receipts (03)
  readonly customer?: SandboxCustomer | null;
  readonly number?: number | null;
  readonly issueTime?: string | null;
  readonly currency?: 'PEN' | 'USD' | null;
  readonly establishmentCode?: string | null;
  readonly paymentTerms?: SandboxPaymentTerms | null;
  readonly exchangeRate?: number | null;
  readonly branch?: SandboxBranch | null;
}

export interface SandboxAffectedDocument {
  readonly documentType: '01' | '03';
  readonly series: string;
  readonly number: number;
}

export type CreditNoteReasonCode =
  '01' | '02' | '03' | '05' | '06' | '07' | '08' | '09' | '10' | '13';

export interface SandboxCreditNoteRequest {
  readonly externalId: string;
  readonly series: string;
  readonly issueDate: string;
  readonly affectedDocument: SandboxAffectedDocument;
  readonly reasonCode: CreditNoteReasonCode;
  readonly reason: string;
  // Reason 13 takes paymentTerms, every other reason takes pricesIncludeIgv and lines
  readonly pricesIncludeIgv?: boolean | null;
  readonly lines?: readonly SandboxLine[] | null;
  readonly paymentTerms?: SandboxPaymentTerms | null;
  readonly number?: number | null;
  readonly issueTime?: string | null;
  readonly branch?: SandboxBranch | null;
}

export interface IssuedDocument {
  readonly id: string;
  readonly externalId: string;
  readonly documentType: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly fullNumber: string;
  readonly issueDate: string;
  readonly currency: string;
  readonly status: DocumentStatus;
  readonly totals: DocumentTotals;
  readonly digestValue: string;
  readonly qrContent: string;
  readonly sunat: SunatAnswer | null;
  readonly error: DocumentProblem | null;
  readonly affectedDocument: {
    readonly id: string;
    readonly documentType: DocumentType;
    readonly series: string;
    readonly number: number;
  } | null;
  readonly links: DocumentLinks;
  readonly createdAt: string;
  readonly updatedAt: string;
  // Omitted when there is nothing to warn about
  readonly warnings?: readonly DocumentWarning[];
}

// issued (201) does not mean accepted, queued (202) is sent later, replayed (200) repeats an externalId
export type SandboxOutcome = 'issued' | 'queued' | 'replayed';

export interface SandboxResult {
  readonly outcome: SandboxOutcome;
  readonly document: IssuedDocument;
}
