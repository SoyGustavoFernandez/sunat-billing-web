import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminSystemApi } from '../api/admin-system.api';
import { isAdminSystemInfo } from '../api/models/system.model';
import { AuthService } from '../auth/auth.service';
import { NAVIGATION_ITEMS } from './navigation-items';

/** Frame of every signed in screen: navigation, environment of SUNAT and sign out. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly systemApi = inject(AdminSystemApi);

  protected readonly items = NAVIGATION_ITEMS;
  protected readonly system = this.auth.system;
  protected readonly apiLabel = computed(() => this.auth.apiBaseUrl() || 'mismo origen');
  // Without a confirmed environment nobody can tell whether the documents are real
  protected readonly environmentUnknown = signal(false);

  ngOnInit(): void {
    // After a page reload the session is restored but the system data is not
    if (this.system() === null) {
      this.systemApi.getSystem().subscribe({
        next: (info) => {
          // Another server may answer 200 with anything
          if (isAdminSystemInfo(info)) {
            this.auth.setSystem(info);
          } else {
            this.environmentUnknown.set(true);
          }
        },
        error: () => {
          this.environmentUnknown.set(true);
        },
      });
    }
  }

  protected signOut(): void {
    this.auth.logout();
  }

  protected focusContent(event: Event, content: HTMLElement): void {
    event.preventDefault();
    content.focus();
  }
}
