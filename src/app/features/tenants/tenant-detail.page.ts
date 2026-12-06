import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminTenantsApi } from '../../core/api/admin-tenants.api';
import { RotatedApiKey, TenantDetail } from '../../core/api/models/tenant.model';
import { NotificationService } from '../../core/notifications/notification.service';
import { LoadStateComponent } from '../../shared/components/load-state/load-state.component';
import { OneTimeSecretComponent } from '../../shared/components/one-time-secret/one-time-secret.component';
import { LimaDateTimePipe } from '../../shared/format/lima-date-time.pipe';
import { LeaveCheck } from '../../shared/routing/leave.guard';
import { isGuid } from '../../shared/routing/query-values';
import { ConfirmService } from '../../shared/services/confirm.service';
import { asApiError } from '../../shared/state/as-api-error';
import { RemoteData } from '../../shared/state/remote-data';
import { CertificateSectionComponent } from './certificate-section.component';
import { ConsultationUrlSectionComponent } from './consultation-url-section.component';
import { CredentialsSectionComponent } from './credentials-section.component';

@Component({
  selector: 'app-tenant-detail-page',
  imports: [
    RouterLink,
    LimaDateTimePipe,
    LoadStateComponent,
    OneTimeSecretComponent,
    CertificateSectionComponent,
    ConsultationUrlSectionComponent,
    CredentialsSectionComponent,
  ],
  templateUrl: './tenant-detail.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantDetailPage implements LeaveCheck {
  private readonly api = inject(AdminTenantsApi);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  // Route parameter
  readonly id = input.required<string>();

  protected readonly validId = computed(() => isGuid(this.id()));
  protected readonly tenant = new RemoteData<TenantDetail>();
  // Kept outside the loaded data so a failed reload cannot take the new key with it
  protected readonly rotated = signal<RotatedApiKey | null>(null);
  protected readonly rotating = signal(false);
  private copied = false;

  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.rotated.set(null);
        this.tenant.clear();
        this.reload();
      });
    });
  }

  canLeave(): boolean | Promise<boolean> {
    if (this.rotating()) {
      return this.confirm.ask({
        title: '¿Salir con la rotación en curso?',
        message: 'Si sales ahora no verás la API Key nueva y tendrás que rotar otra vez.',
        confirmLabel: 'Salir igualmente',
        cancelLabel: 'Quedarme',
        danger: true,
      });
    }

    if (this.rotated() === null || this.copied) {
      return true;
    }

    return this.confirm.ask({
      title: '¿Salir sin copiar la API Key?',
      message: 'No se vuelve a mostrar y la anterior vence en 24 horas.',
      confirmLabel: 'Salir sin copiar',
      cancelLabel: 'Quedarme',
      danger: true,
    });
  }

  protected reload(): void {
    if (this.validId()) {
      this.tenant.load(this.api.get(this.id()));
    }
  }

  protected markCopied(): void {
    this.copied = true;
  }

  protected hideKey(): void {
    this.rotated.set(null);
  }

  protected async rotate(): Promise<void> {
    const id = this.id();
    const accepted = await this.confirm.ask({
      title: '¿Rotar la API Key?',
      message:
        'Se crea una clave nueva y la anterior sigue funcionando 24 horas. Si rotas otra vez, la que ' +
        'vas a ver ahora pasa a ser la anterior y vence en 24 horas, aunque la empresa ya la use.',
      confirmLabel: 'Rotar API Key',
      danger: true,
    });
    if (!accepted || this.rotating() || id !== this.id()) {
      return;
    }

    this.rotating.set(true);
    // Never cancelled nor retried: the new key only travels in this answer
    this.api
      .rotateApiKey(id)
      .pipe(
        finalize(() => {
          this.rotating.set(false);
        }),
      )
      .subscribe({
        next: (result) => {
          if (this.destroyRef.destroyed) {
            return;
          }

          this.copied = false;
          this.rotated.set(result);
          this.reload();
        },
        error: (failure: unknown) => {
          const error = asApiError(failure);
          if (error.kind === 'client') {
            this.notifications.error(error.message);
          }
        },
      });
  }
}
