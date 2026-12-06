export type NotificationLevel = 'info' | 'success' | 'warning' | 'error';

export interface AppNotification {
  readonly id: number;
  readonly level: NotificationLevel;
  readonly message: string;
}
