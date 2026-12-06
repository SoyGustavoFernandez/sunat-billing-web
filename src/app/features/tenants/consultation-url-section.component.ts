import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors } from '../../shared/forms/apply-server-errors';
import { controlError } from '../../shared/forms/control-error';
import { notBlank, webUrl } from '../../shared/forms/text-validators';
import { ConfirmService } from '../../shared/services/confirm.service';
import { asApiError } from '../../shared/state/as-api-error';

@Component({
  selector: 'app-consultation-url-section',
  imports: [ReactiveFormsModule],
  templateUrl: './consultation-url-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsultationUrlSectionComponent {
  private readonly api = inject(AdminTenantsApi);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);

  readonly tenantId = input.required<string>();
  readonly consultationUrl = input.required<string | null>();
  readonly changed = output();

  protected readonly form = inject(NonNullableFormBuilder).group({
    consultationUrl: ['', [notBlank, webUrl(['https:', 'http:'], 200)]],
  });
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal('');

  constructor() {
    effect(() => {
      const current = this.consultationUrl() ?? '';
      untracked(() => {
        this.form.reset({ consultationUrl: current });
      });
    });
  }

  protected error(path: string): string {
    return controlError(this.form.get(path), this.submitted());
  }

  protected save(): void {
    this.submitted.set(true);
    if (this.form.valid) {
      const { consultationUrl } = this.form.getRawValue();
      this.run(
        this.api.setConsultationUrl(this.tenantId(), consultationUrl),
        'URL de consulta guardada.',
      );
    }
  }

  protected async remove(): Promise<void> {
    const accepted = await this.confirm.ask({
      title: '¿Eliminar la URL de consulta?',
      message: 'Los próximos PDF usarán la dirección configurada por defecto en la API.',
      confirmLabel: 'Eliminar URL',
      danger: true,
    });
    if (accepted) {
      this.run(this.api.deleteConsultationUrl(this.tenantId()), 'URL de consulta eliminada.');
    }
  }

  private run(write: Observable<unknown>, done: string): void {
    if (this.busy()) {
      return;
    }

    this.busy.set(true);
    this.errorMessage.set('');
    write
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.submitted.set(false);
          this.notifications.success(done);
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
