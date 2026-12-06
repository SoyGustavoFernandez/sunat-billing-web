import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { TenantSolUser } from '../../core/api/models/tenant.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { notBlank } from '../../shared/forms/text-validators';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { asApiError } from '../../shared/state/as-api-error';

@Component({
  selector: 'app-credentials-section',
  imports: [ReactiveFormsModule, LimaDateTimePipe],
  templateUrl: './credentials-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CredentialsSectionComponent {
  private readonly api = inject(AdminTenantsApi);
  private readonly notifications = inject(NotificationService);

  readonly tenantId = input.required<string>();
  readonly sol = input.required<TenantSolUser | null>();
  readonly changed = output();

  protected readonly form = inject(NonNullableFormBuilder).group({
    user: ['', [notBlank, Validators.maxLength(20)]],
    password: ['', [notBlank, Validators.maxLength(100)]],
  });
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected submit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');
    if (this.busy() || this.form.invalid) {
      return;
    }

    const value = this.form.getRawValue();
    this.busy.set(true);
    this.api
      .replaceCredentials(this.tenantId(), { user: value.user.trim(), password: value.password })
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.form.reset();
          this.submitted.set(false);
          this.notifications.success('Credenciales SOL actualizadas.');
          this.changed.emit();
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          this.errorMessage.set(error.message);
          applyServerErrors(this.form, error);
        },
      });
  }
}
