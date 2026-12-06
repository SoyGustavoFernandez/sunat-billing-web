import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { RegisterTenantRequest, RegisteredTenant } from '../../core/api/models/tenant.model';
import { TenantRegistrationApi } from '../../core/api/tenant-registration.api';
import { OneTimeSecretComponent } from '../../shared/components/one-time-secret/one-time-secret.component';
import { PfxInputComponent } from '../../shared/components/pfx-input/pfx-input.component';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { rucValidator } from '../../shared/forms/ruc';
import { digits, nameLength, notBlank, webUrl } from '../../shared/forms/text-validators';
import { LeaveCheck } from '../../shared/routing/leave.guard';
import { ConfirmService } from '../../shared/services/confirm.service';
import { asApiError } from '../../shared/state/as-api-error';
import { Countdown } from '../../shared/state/countdown';

// Business error codes tied to the control the person has to fix
const CODE_FIELDS = Object.fromEntries([
  ['Tenant.Ruc.Duplicated', 'ruc'],
  ['Tenant.Ruc.Invalid', 'ruc'],
  ['Tenant.Certificate.Invalid', 'certificate.pfxBase64'],
  ['Tenant.Certificate.Expired', 'certificate.pfxBase64'],
  ['Tenant.Certificate.RucMismatch', 'certificate.pfxBase64'],
  ['Tenant.Certificate.WrongPassword', 'certificate.password'],
]);

@Component({
  selector: 'app-tenant-create-page',
  imports: [ReactiveFormsModule, RouterLink, OneTimeSecretComponent, PfxInputComponent],
  templateUrl: './tenant-create.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantCreatePage implements LeaveCheck {
  private readonly api = inject(TenantRegistrationApi);
  private readonly confirm = inject(ConfirmService);
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly form = this.builder.group({
    ruc: ['', [notBlank, rucValidator]],
    legalName: ['', [notBlank, nameLength, Validators.maxLength(200)]],
    tradeName: ['', [nameLength, Validators.maxLength(200)]],
    address: this.builder.group({
      ubigeo: ['', [notBlank, digits(6)]],
      department: ['', [notBlank, Validators.maxLength(30)]],
      province: ['', [notBlank, Validators.maxLength(30)]],
      district: ['', [notBlank, Validators.maxLength(30)]],
      urbanization: ['', Validators.maxLength(25)],
      addressLine: ['', [notBlank, nameLength, Validators.maxLength(200)]],
      establishmentCode: ['0000', digits(4)],
    }),
    sol: this.builder.group({
      user: ['', [notBlank, Validators.maxLength(20)]],
      password: ['', [notBlank, Validators.maxLength(100)]],
    }),
    certificate: this.builder.group({
      pfxBase64: ['', Validators.required],
      password: ['', Validators.maxLength(100)],
    }),
    consultationUrl: ['', webUrl(['https:', 'http:'], 200)],
  });

  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly extraErrors = signal<readonly string[]>([]);
  protected readonly issued = signal<Omit<RegisteredTenant, 'apiKey'> | null>(null);
  // Memory only, emptied as soon as the person says it is saved
  protected readonly apiKey = signal('');
  protected readonly wait = new Countdown();
  private copied = false;

  canLeave(): boolean | Promise<boolean> {
    if (this.busy()) {
      return this.confirm.ask({
        title: '¿Salir con el alta en curso?',
        message: 'Si sales ahora no verás la API Key de la empresa y tendrás que rotarla.',
        confirmLabel: 'Salir igualmente',
        cancelLabel: 'Quedarme',
        danger: true,
      });
    }

    if (this.apiKey() === '' || this.copied) {
      return true;
    }

    return this.confirm.ask({
      title: '¿Salir sin copiar la API Key?',
      message: 'No se vuelve a mostrar. Si la pierdes, tendrás que rotarla desde la empresa.',
      confirmLabel: 'Salir sin copiar',
      cancelLabel: 'Quedarme',
      danger: true,
    });
  }

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected setCertificate(base64: string): void {
    this.form.controls.certificate.controls.pfxBase64.setValue(base64);
  }

  protected markCopied(): void {
    this.copied = true;
  }

  protected hideKey(): void {
    this.apiKey.set('');
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');
    this.extraErrors.set([]);
    if (this.busy() || this.wait.remaining() > 0) {
      return;
    }

    if (this.form.invalid) {
      this.focusFirstError();
      return;
    }

    this.busy.set(true);
    this.api
      .register(this.request())
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
      )
      .subscribe({
        next: ({ apiKey, ...tenant }) => {
          // Secrets are forgotten as soon as the API has them
          this.form.reset();
          this.submitted.set(false);
          this.copied = false;
          this.apiKey.set(apiKey);
          this.issued.set(tenant);
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          this.errorMessage.set(error.message);
          this.extraErrors.set(applyServerErrors(this.form, error, CODE_FIELDS));
          this.wait.start(error.retryAfterSeconds ?? 0);
          this.focusFirstError();
        },
      });
  }

  private focusFirstError(): void {
    // The invalid marks are painted with the next render
    setTimeout(() => {
      this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

  private request(): RegisterTenantRequest {
    const value = this.form.getRawValue();
    const optional = (text: string): string | null => text.trim() || null;
    return {
      ruc: value.ruc,
      legalName: value.legalName.trim(),
      tradeName: optional(value.tradeName),
      address: {
        ubigeo: value.address.ubigeo,
        department: value.address.department.trim(),
        province: value.address.province.trim(),
        district: value.address.district.trim(),
        urbanization: optional(value.address.urbanization),
        addressLine: value.address.addressLine.trim(),
        establishmentCode: optional(value.address.establishmentCode),
      },
      sol: { user: value.sol.user.trim(), password: value.sol.password },
      certificate: { ...value.certificate },
      consultationUrl: optional(value.consultationUrl),
    };
  }
}
