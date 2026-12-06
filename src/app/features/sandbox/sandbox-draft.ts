import {
  CreditNoteReasonCode,
  SandboxCreditNoteRequest,
  SandboxInvoiceRequest,
  SandboxLine,
} from '../../core/api/models/sandbox.model';

export type SandboxKind = '03' | '01' | '07';

export interface SandboxDraftLine {
  readonly description: string;
  readonly quantity: string;
  readonly unitPrice: string;
}

/** Raw values of the form, kept so that a retry sends exactly the same content. */
export interface SandboxDraft {
  readonly tenantId: string;
  readonly kind: SandboxKind;
  readonly series: string;
  readonly issueDate: string;
  readonly pricesIncludeIgv: boolean;
  // Empty means a receipt without identified customer
  readonly customerType: '' | '1' | '6';
  readonly customerNumber: string;
  readonly customerName: string;
  readonly affectedType: '01' | '03';
  readonly affectedSeries: string;
  readonly affectedNumber: string;
  readonly reasonCode: CreditNoteReasonCode;
  readonly reason: string;
  readonly lines: readonly SandboxDraftLine[];
}

// Series reserved for tests, so they never mix with the ones a company really numbers
export function qaSeries(kind: SandboxKind, affectedType: '01' | '03'): string {
  const receipt = kind === '03' || (kind === '07' && affectedType === '03');
  return receipt ? 'BQA1' : 'FQA1';
}

export function seriesPattern(kind: SandboxKind, affectedType: '01' | '03'): RegExp {
  return new RegExp(`^${qaSeries(kind, affectedType).charAt(0)}[A-Z0-9]{3}$`);
}

function lines(draft: SandboxDraft): SandboxLine[] {
  return draft.lines.map((line) => ({
    description: line.description.trim(),
    quantity: Number(line.quantity),
    unitPrice: Number(line.unitPrice),
  }));
}

export function toInvoiceRequest(draft: SandboxDraft, externalId: string): SandboxInvoiceRequest {
  const identified = draft.kind === '01' || draft.customerType !== '';
  return {
    externalId,
    documentType: draft.kind === '01' ? '01' : '03',
    series: draft.series,
    issueDate: draft.issueDate,
    pricesIncludeIgv: draft.pricesIncludeIgv,
    lines: lines(draft),
    customer: identified
      ? {
          documentType: draft.kind === '01' ? '6' : draft.customerType,
          documentNumber: draft.customerNumber.trim(),
          name: draft.customerName.trim(),
        }
      : null,
  };
}

export function toCreditNoteRequest(
  draft: SandboxDraft,
  externalId: string,
): SandboxCreditNoteRequest {
  return {
    externalId,
    series: draft.series,
    issueDate: draft.issueDate,
    pricesIncludeIgv: draft.pricesIncludeIgv,
    affectedDocument: {
      documentType: draft.affectedType,
      series: draft.affectedSeries.trim().toUpperCase(),
      number: Number(draft.affectedNumber),
    },
    reasonCode: draft.reasonCode,
    reason: draft.reason.trim(),
    lines: lines(draft),
  };
}
