import { Injectable, signal } from '@angular/core';
import { AppNotification, NotificationLevel } from './notification';

// Errors stay on screen until the user closes them
const LIFETIME_MS: Readonly<Record<NotificationLevel, number | null>> = {
  info: 6000,
  success: 6000,
  warning: 12000,
  error: null,
};

const MAX_VISIBLE = 4;

/** Queue of messages shown by the notification center. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly items = signal<readonly AppNotification[]>([]);
  private nextId = 1;

  readonly notifications = this.items.asReadonly();

  info(message: string): number {
    return this.push('info', message);
  }

  success(message: string): number {
    return this.push('success', message);
  }

  warning(message: string): number {
    return this.push('warning', message);
  }

  error(message: string): number {
    return this.push('error', message);
  }

  dismiss(id: number): void {
    this.items.update((items) => items.filter((item) => item.id !== id));
  }

  clear(): void {
    this.items.set([]);
  }

  private push(level: NotificationLevel, message: string): number {
    const repeated = this.items().find((item) => item.level === level && item.message === message);
    if (repeated !== undefined) {
      return repeated.id;
    }

    const id = this.nextId++;
    this.items.update((items) => [...items, { id, level, message }].slice(-MAX_VISIBLE));

    const lifetime = LIFETIME_MS[level];
    if (lifetime !== null) {
      setTimeout(() => {
        this.dismiss(id);
      }, lifetime);
    }

    return id;
  }
}
