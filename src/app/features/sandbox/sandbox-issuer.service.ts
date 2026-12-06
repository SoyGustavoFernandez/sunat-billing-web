import { Injectable, inject, signal } from '@angular/core';
import { AdminSandboxApi } from '../../core/api/admin-sandbox.api';
import { SandboxResult } from '../../core/api/models/sandbox.model';
import { ApiError } from '../../core/errors/api-error';
import { asApiError } from '../../shared/state/as-api-error';
import { SandboxDraft, toCreditNoteRequest, toInvoiceRequest } from './sandbox-draft';

function newExternalId(): string {
  return `qa-${crypto.randomUUID()}`;
}

/**
 * One test document at a time. It outlives the screen so the externalId survives navigation and a
 * retry can never issue a second document.
 */
@Injectable({ providedIn: 'root' })
export class SandboxIssuer {
  private readonly api = inject(AdminSandboxApi);

  private readonly id = signal(newExternalId());
  private readonly sending = signal(false);
  private readonly outcome = signal<SandboxResult | null>(null);
  private readonly failure = signal<ApiError | null>(null);

  readonly externalId = this.id.asReadonly();
  readonly busy = this.sending.asReadonly();
  readonly result = this.outcome.asReadonly();
  readonly error = this.failure.asReadonly();
  draft: SandboxDraft | null = null;

  send(draft: SandboxDraft): void {
    if (this.busy() || this.result() !== null) {
      return;
    }

    this.draft = draft;
    this.sending.set(true);
    this.failure.set(null);
    const request =
      draft.kind === '07'
        ? this.api.issueCreditNote(draft.tenantId, toCreditNoteRequest(draft, this.externalId()))
        : this.api.issueInvoice(draft.tenantId, toInvoiceRequest(draft, this.externalId()));

    // Not cancelled when the screen is left: the answer is still wanted
    request.subscribe({
      next: (result) => {
        this.outcome.set(result);
        this.sending.set(false);
      },
      error: (failure: unknown) => {
        this.failure.set(asApiError(failure));
        this.sending.set(false);
      },
    });
  }

  /** Starts another document, only on an explicit request of the person. */
  renew(): void {
    if (!this.busy()) {
      this.id.set(newExternalId());
      this.outcome.set(null);
      this.failure.set(null);
    }
  }
}
