import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let nextId = 0;

/** Modal dialog with trapped focus, Escape support and focus restored on close. */
@Component({
  selector: 'app-dialog',
  template: `
    <dialog #dialog class="dialog" [attr.aria-labelledby]="headingId" (cancel)="onCancel($event)">
      @if (open()) {
        <h2 class="dialog__title" [id]="headingId">{{ heading() }}</h2>
        <ng-content />
      }
    </dialog>
  `,
  // Keys bubble from the controls of the dialog up to the host
  host: { '(keydown)': 'onKeydown($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogComponent {
  readonly open = input.required<boolean>();
  readonly heading = input.required<string>();
  readonly dismissed = output();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private opener: HTMLElement | null = null;
  protected readonly headingId = `dialog-title-${String(++nextId)}`;

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.open()) {
        this.show(element);
      } else if (element.hasAttribute('open')) {
        this.hide(element);
      }
    });
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.dismissed.emit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.dismissed.emit();
    } else if (event.key === 'Tab') {
      this.keepFocusInside(event);
    }
  }

  private show(element: HTMLDialogElement): void {
    if (element.hasAttribute('open')) {
      return;
    }

    const active = element.ownerDocument.activeElement;
    this.opener = active instanceof HTMLElement ? active : null;
    if (typeof element.showModal === 'function') {
      element.showModal();
    } else {
      element.setAttribute('open', '');
    }

    // The content is rendered after this effect runs
    setTimeout(() => {
      element.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    });
  }

  private hide(element: HTMLDialogElement): void {
    if (typeof element.close === 'function') {
      element.close();
    } else {
      element.removeAttribute('open');
    }

    this.opener?.focus();
    this.opener = null;
  }

  private keepFocusInside(event: KeyboardEvent): void {
    const element = this.dialog().nativeElement;
    const items = [...element.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items.at(-1);
    const active = element.ownerDocument.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
