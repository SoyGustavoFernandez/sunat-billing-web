import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { AdminTenantsApi } from '../../../core/api/admin-tenants.api';
import { Page } from '../../../core/api/models/page.model';
import { TenantListItem } from '../../../core/api/models/tenant.model';
import { RemoteData } from '../../state/remote-data';

let nextId = 0;

/** Company picker with the first hundred companies, the largest page the API gives. */
@Component({
  selector: 'app-tenant-select',
  template: `
    <div class="field">
      <label class="field__label" [class.visually-hidden]="labelHidden()" [for]="selectId">{{
        label()
      }}</label>
      <select
        class="select"
        [id]="selectId"
        [attr.aria-invalid]="invalid()"
        [attr.aria-describedby]="selectId + '-hint'"
        (change)="pick($event)"
      >
        <option value="" [selected]="value() === ''">{{ placeholder() }}</option>
        @for (tenant of options(); track tenant.tenantId) {
          <option [value]="tenant.tenantId" [selected]="tenant.tenantId === value()">
            {{ tenant.legalName }} · {{ tenant.ruc }}{{ tenant.isActive ? '' : ' (inactiva)' }}
          </option>
        }
        @if (unlisted()) {
          <option [value]="value()" selected>Empresa seleccionada</option>
        }
      </select>
      <span class="field__hint" [id]="selectId + '-hint'">
        @if (companies.error(); as failure) {
          <span class="text-critical">{{ failure.message }}</span>
          <button type="button" class="btn btn--sm" (click)="load()">Reintentar</button>
        } @else if (truncated()) {
          Se listan las primeras 100; para otra, entra desde Empresas.
        }
      </span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantSelectComponent implements OnInit {
  private readonly api = inject(AdminTenantsApi);

  readonly value = input('');
  readonly label = input('Empresa');
  // For toolbars, where the placeholder already says what the list is about
  readonly labelHidden = input(false);
  readonly placeholder = input('Todas las empresas');
  readonly activeOnly = input(false);
  readonly invalid = input(false);
  readonly valueChange = output<string>();

  protected readonly selectId = `tenant-select-${String(++nextId)}`;
  protected readonly companies = new RemoteData<Page<TenantListItem>>();
  protected readonly options = computed(() =>
    (this.companies.value()?.items ?? []).filter((item) => !this.activeOnly() || item.isActive),
  );
  protected readonly unlisted = computed(
    () => this.value() !== '' && !this.options().some((item) => item.tenantId === this.value()),
  );
  protected readonly truncated = computed(() => {
    const page = this.companies.value();
    return page !== null && page.total > page.items.length;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.companies.load(this.api.list({ pageSize: 100 }));
  }

  protected pick(event: Event): void {
    this.valueChange.emit((event.target as HTMLSelectElement).value);
  }
}
