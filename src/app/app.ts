import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogComponent } from './shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationCenterComponent } from './shared/components/notification-center/notification-center.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NotificationCenterComponent, ConfirmDialogComponent],
  template: '<router-outlet /><app-notification-center /><app-confirm-dialog />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
