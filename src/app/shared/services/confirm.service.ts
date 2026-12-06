import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly danger?: boolean;
}

export interface PendingConfirm extends ConfirmOptions {
  readonly resolve: (accepted: boolean) => void;
}

/** One question at a time, rendered by the confirm dialog of the root component. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly current = signal<PendingConfirm | null>(null);

  readonly pending = this.current.asReadonly();

  ask(options: ConfirmOptions): Promise<boolean> {
    // A question left unanswered counts as a refusal
    this.answer(false);
    return new Promise((resolve) => {
      this.current.set({ ...options, resolve });
    });
  }

  answer(accepted: boolean): void {
    const pending = this.current();
    if (pending !== null) {
      this.current.set(null);
      pending.resolve(accepted);
    }
  }
}
