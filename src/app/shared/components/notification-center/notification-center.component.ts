import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NotificationService } from '../../../core/notifications/notification.service';

/** Both live regions stay in the DOM so screen readers announce what is added to them. */
@Component({
  selector: 'app-notification-center',
  templateUrl: './notification-center.component.html',
  styleUrl: './notification-center.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationCenterComponent {
  private readonly service = inject(NotificationService);

  protected readonly errors = computed(() =>
    this.service.notifications().filter((item) => item.level === 'error'),
  );
  protected readonly messages = computed(() =>
    this.service.notifications().filter((item) => item.level !== 'error'),
  );

  protected dismiss(id: number): void {
    this.service.dismiss(id);
  }
}
