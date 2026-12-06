import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CreditNoteReasonCode, SandboxOutcome } from '../../core/api/models/sandbox.model';
import { AuthService } from '../../core/auth/auth.service';
import { DocumentStatusComponent } from '../../shared/components/document-status/document-status.component';
import { TenantSelectComponent } from '../../shared/components/tenant-select/tenant-select.component';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { rucValidator } from '../../shared/forms/ruc';
import { digits, nameLength, notBlank } from '../../shared/forms/text-validators';
import { AmountPipe } from '../../shared/format/amount.pipe';
import { todayInLima } from '../../shared/format/today-in-lima';
import { ConfirmService } from '../../shared/services/confirm.service';
import {
  SandboxDraft,
  SandboxDraftLine,
  SandboxKind,
  qaSeries,
  seriesPattern,
} from './sandbox-draft';
import { SandboxIssuer } from './sandbox-issuer.service';

const OUTCOME_TEXTS: Readonly<Record<SandboxOutcome, string>> = {
  issued: 'Comprobante emitido. Revisa su estado: emitido no significa aceptado.',
  queued: 'Quedó en cola: la API lo enviará a SUNAT en un momento.',
  replayed: 'Ese externalId ya se había emitido: no se creó un comprobante nuevo.',
};

export const CREDIT_REASONS: readonly { readonly code: CreditNoteReasonCode; label: string }[] = [
  { code: '01', label: 'Anulación de la operación' },
  { code: '02', label: 'Anulación por error en el RUC' },
  { code: '03', label: 'Corrección por error en la descripción' },
  { code: '05', label: 'Descuento por ítem' },
  { code: '06', label: 'Devolución total' },
  { code: '07', label: 'Devolución por ítem' },
  { code: '08', label: 'Bonificación' },
  { code: '09', label: 'Disminución en el valor' },
  { code: '10', label: 'Otros conceptos' },
];

// Names the API gives to fields whose control is called otherwise
const FIELD_CONTROLS: Readonly<Record<string, string>> = {
  'customer.documentType': 'customerType',
  'customer.documentNumber': 'customerNumber',
  'customer.name': 'customerName',
  'affectedDocument.series': 'affectedSeries',
  'affectedDocument.number': 'affectedNumber',
};

const POSITIVE = /^(?=.*[1-9])\d{1,9}(\.\d{1,10})?$/;

@Component({
  selector: 'app-sandbox-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AmountPipe,
    DocumentStatusComponent,
    TenantSelectComponent,
  ],
  templateUrl: './sandbox.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SandboxPage {
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly issuer = inject(SandboxIssuer);

  protected readonly system = this.auth.system;
  protected readonly available = computed(
    () => this.system()?.environment === 'BETA' && this.system()?.sandboxEnabled === true,
  );
  protected readonly reasons = CREDIT_REASONS;
  protected readonly outcomeTexts = OUTCOME_TEXTS;
  protected readonly submitted = signal(false);
  protected readonly tenantId = signal('');
  protected readonly extraErrors = signal<readonly string[]>([]);
  // Network and server failures leave the outcome unknown, only the same externalId is safe then
  protected readonly unknownOutcome = computed(() => {
    const kind = this.issuer.error()?.kind;
    return kind === 'network' || kind === 'server';
  });
  // The form freezes once a document was sent and its fate is open or known
  protected readonly locked = computed(
    () => this.issuer.busy() || this.unknownOutcome() || this.issuer.result() !== null,
  );

  protected readonly lines = new FormArray([this.newLine()]);
  protected readonly form = this.builder.group({
    kind: this.builder.control<SandboxKind>('03'),
    series: ['BQA1', notBlank],
    issueDate: [this.system()?.limaDate ?? todayInLima(), Validators.required],
    pricesIncludeIgv: [true],
    customerType: this.builder.control<'' | '1' | '6'>(''),
    customerNumber: [''],
    customerName: [''],
    affectedType: this.builder.control<'01' | '03'>('01'),
    affectedSeries: ['', [notBlank, Validators.maxLength(4)]],
    affectedNumber: ['', [Validators.required, Validators.pattern(/^[1-9]\d{0,7}$/)]],
    reasonCode: this.builder.control<CreditNoteReasonCode>('01'),
    reason: ['', [notBlank, Validators.maxLength(255)]],
    lines: this.lines,
  });

  constructor() {
    this.restore();
    this.configure();
    this.form.controls.kind.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.resetSeries();
    });
    this.form.controls.affectedType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.resetSeries();
    });
    this.form.controls.customerType.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.configure();
    });
    effect(() => {
      const error = this.issuer.error();
      untracked(() => {
        if (error !== null) {
          this.extraErrors.set(applyServerErrors(this.form, error, {}, FIELD_CONTROLS));
        }
      });
    });
  }

  protected get kind(): SandboxKind {
    return this.form.controls.kind.value;
  }

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected addLine(): void {
    this.lines.push(this.newLine());
  }

  protected removeLine(index: number): void {
    if (this.lines.length > 1) {
      this.lines.removeAt(index);
    }
  }

  protected submit(): void {
    this.submitted.set(true);
    this.extraErrors.set([]);
    if (!this.available()) {
      return;
    }

    // After an unknown outcome only the original content may travel under the same externalId
    const original = this.issuer.draft;
    if (this.unknownOutcome() && original !== null) {
      this.issuer.send(original);
      return;
    }

    if (this.tenantId() === '' || this.form.invalid) {
      return;
    }

    this.issuer.send(this.draft());
  }

  protected async prepareAnother(): Promise<void> {
    if (this.unknownOutcome()) {
      const accepted = await this.confirm.ask({
        title: '¿Preparar otro comprobante?',
        message:
          'No se sabe si el anterior llegó a emitirse. Con un externalId nuevo podrías duplicarlo: ' +
          'revisa antes en Comprobantes.',
        confirmLabel: 'Preparar otro',
        danger: true,
      });
      if (!accepted) {
        return;
      }
    }

    this.submitted.set(false);
    this.extraErrors.set([]);
    this.issuer.renew();
  }

  private draft(): SandboxDraft {
    const value = this.form.getRawValue();
    return { ...value, series: value.series.trim().toUpperCase(), tenantId: this.tenantId() };
  }

  private restore(): void {
    const draft = this.issuer.draft;
    if (draft === null) {
      return;
    }

    while (this.lines.length < draft.lines.length) {
      this.addLine();
    }

    const { tenantId, lines, ...values } = draft;
    this.tenantId.set(tenantId);
    this.form.setValue({ ...values, lines: lines.map((line) => ({ ...line })) });
  }

  private resetSeries(): void {
    const { kind, affectedType } = this.form.getRawValue();
    this.form.controls.series.setValue(qaSeries(kind, affectedType));
    this.configure();
  }

  // Only the controls of the chosen kind take part in the validation
  private configure(): void {
    const { kind, affectedType, customerType } = this.form.getRawValue();
    const controls = this.form.controls;
    controls.series.setValidators([
      notBlank,
      Validators.pattern(seriesPattern(kind, affectedType)),
    ]);
    controls.series.updateValueAndValidity({ emitEvent: false });

    const note = kind === '07';
    for (const control of [
      controls.affectedType,
      controls.affectedSeries,
      controls.affectedNumber,
      controls.reasonCode,
      controls.reason,
    ]) {
      if (note) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }

    const invoice = kind === '01';
    const identified = invoice || (kind === '03' && customerType !== '');
    const numberRule = invoice || customerType === '6' ? rucValidator : digits(8);
    controls.customerNumber.setValidators(identified ? [notBlank, numberRule] : []);
    controls.customerName.setValidators(
      identified ? [notBlank, nameLength, Validators.maxLength(200)] : [],
    );
    controls.customerNumber.updateValueAndValidity({ emitEvent: false });
    controls.customerName.updateValueAndValidity({ emitEvent: false });
  }

  private newLine() {
    return this.builder.group({
      description: ['PRODUCTO DE PRUEBA', [notBlank, Validators.maxLength(500)]],
      quantity: ['1', [Validators.required, Validators.pattern(POSITIVE)]],
      unitPrice: ['10.00', [Validators.required, Validators.pattern(POSITIVE)]],
    } satisfies Record<keyof SandboxDraftLine, unknown>);
  }
}
