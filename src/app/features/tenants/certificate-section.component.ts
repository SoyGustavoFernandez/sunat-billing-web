import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { TenantCertificate } from '../../core/api/models/tenant.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { CertificateBadgeComponent } from '../../shared/components/certificate-badge/certificate-badge.component';
import { PfxInputComponent } from '../../shared/components/pfx-input/pfx-input.component';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { asApiError } from '../../shared/state/as-api-error';

const CODE_FIELDS = {
  'Tenant.Certificate.Invalid': 'pfxBase64',
  'Tenant.Certificate.Expired': 'pfxBase64',
  'Tenant.Certificate.RucMismatch': 'pfxBase64',
  'Tenant.Certificate.WrongPassword': 'password',
};

@Component({
  selector: 'app-certificate-section',
  imports: [ReactiveFormsModule, CertificateBadgeComponent, LimaDateTimePipe, PfxInputComponent],
  templateUrl: './certificate-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CertificateSectionComponent {
  private readonly api = inject(AdminTenantsApi);
  private readonly notifications = inject(NotificationService);

  readonly tenantId = input.required<string>();
  readonly certificate = input.required<TenantCertificate | null>();
  readonly changed = output();

  protected readonly form = inject(NonNullableFormBuilder).group({
    pfxBase64: ['', Validators.required],
    password: ['', Validators.maxLength(100)],
  });
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');
  // Bumped to recreate the file input, which cannot be cleared through the form
  protected readonly resets = signal(0);

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected setCertificate(base64: string): void {
    this.form.controls.pfxBase64.setValue(base64);
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');
    if (this.busy() || this.form.invalid) {
      return;
    }

    this.busy.set(true);
    this.api
      .replaceCertificate(this.tenantId(), this.form.getRawValue())
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.form.reset();
          this.submitted.set(false);
          this.resets.update((value) => value + 1);
          this.notifications.success('Certificado actualizado.');
          this.changed.emit();
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          this.errorMessage.set(error.message);
          applyServerErrors(this.form, error, CODE_FIELDS);
        },
      });
  }
}
