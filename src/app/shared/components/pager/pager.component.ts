import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PAGE_SIZES } from '../../routing/query-values';

/** Page navigation of a server side list. */
@Component({
  selector: 'app-pager',
  template: `
    <nav class="pager" aria-label="Paginación">
      <span aria-live="polite">{{ summary() }}</span>
      <label class="pager__size">
        Filas
        <select class="select" (change)="changeSize($event)">
          @for (size of sizes; track size) {
            <option [value]="size" [selected]="size === pageSize()">{{ size }}</option>
          }
        </select>
      </label>
      <button type="button" class="btn btn--sm" [disabled]="page() <= 1" (click)="go(page() - 1)">
        Anterior
      </button>
      <span>Página {{ page() }} de {{ pages() }}</span>
      <button
        type="button"
        class="btn btn--sm"
        [disabled]="page() >= pages()"
        (click)="go(page() + 1)"
      >
        Siguiente
      </button>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagerComponent {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly sizes = PAGE_SIZES;
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  protected readonly summary = computed(() => {
    const total = this.total();
    const first = (this.page() - 1) * this.pageSize() + 1;
    if (total === 0) {
      return 'Sin resultados';
    }

    if (first > total) {
      return `Página fuera de rango (${String(total)} resultados)`;
    }

    const last = Math.min(total, this.page() * this.pageSize());
    return `${String(first)}–${String(last)} de ${String(total)}`;
  });

  protected go(page: number): void {
    // A page beyond the end goes back to the last real one
    this.pageChange.emit(Math.min(Math.max(1, page), this.pages()));
  }

  protected changeSize(event: Event): void {
    this.pageSizeChange.emit(Number((event.target as HTMLSelectElement).value));
  }
}
