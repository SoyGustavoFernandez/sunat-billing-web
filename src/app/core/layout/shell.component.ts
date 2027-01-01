import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { exhaustMap, filter, merge, of } from 'rxjs';
import { autoRefreshTicks } from '../../shared/state/auto-refresh-ticks';
import { BrandComponent } from '../../shared/brand/brand.component';
import { KompilaFooterComponent } from '../../shared/ui/kompila-footer.component';
import { AdminSystemApi } from '../api/admin-system.api';
import { isAdminSystemInfo } from '../api/models/system.model';
import { AuthService } from '../auth/auth.service';
import {
  HealthStatus,
  SERVICE_STATE_BADGES,
  SERVICE_STATE_LABELS,
} from '../health/health-status.service';
import { NAVIGATION_ITEMS } from './navigation-items';

const HEALTH_SECONDS = 60;
const MOBILE_QUERY = '(max-width: 47.99rem)';

/** Frame of every signed in screen: sidebar, environment of SUNAT, health and sign out. */
@Component({
  selector: 'app-shell',
  imports: [
    NgTemplateOutlet,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    BrandComponent,
    KompilaFooterComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  host: {
    '[class.shell--collapsed]': 'collapsed()',
    '(keydown.escape)': 'closeMenu()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly systemApi = inject(AdminSystemApi);
  private readonly health = inject(HealthStatus);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly sidebar = viewChild.required<ElementRef<HTMLElement>>('sidebar');
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private lastPath = '';

  protected readonly items = computed(() =>
    NAVIGATION_ITEMS.filter((item) => !item.betaOnly || this.system()?.environment === 'BETA'),
  );
  protected readonly system = this.auth.system;
  // Empty when the portal reaches the API through its own server, which is the normal case
  protected readonly apiLabel = this.auth.apiBaseUrl;
  // Without a confirmed environment nobody can tell whether the documents are real
  protected readonly environmentUnknown = signal(false);
  protected readonly collapsed = signal(false);
  protected readonly menuOpen = signal(false);
  // Read by screen readers after each change of screen
  protected readonly announcement = signal('');
  protected readonly healthLabel = computed(() => SERVICE_STATE_LABELS[this.health.state()]);
  protected readonly healthBadge = computed(() => SERVICE_STATE_BADGES[this.health.state()]);

  ngOnInit(): void {
    this.loadSystem();
    this.watchHealth();
    this.closeMenuOnNavigation();
    this.moveFocusOnNavigation();
  }

  protected openMenu(): void {
    this.menuOpen.set(true);
    // The sidebar becomes visible with the next render
    setTimeout(() => {
      this.sidebar().nativeElement.querySelector<HTMLElement>('a, button')?.focus();
    });
  }

  protected closeMenu(): void {
    if (this.menuOpen()) {
      this.menuOpen.set(false);
      setTimeout(() => {
        this.menuButton().nativeElement.focus();
      });
    }
  }

  protected toggleCollapsed(): void {
    this.collapsed.update((value) => !value);
  }

  protected signOut(): void {
    this.auth.logout();
  }

  protected focusContent(event: Event, content: HTMLElement): void {
    event.preventDefault();
    content.focus();
  }

  private loadSystem(): void {
    // After a page reload the session is restored but the system data is not
    if (this.system() !== null) {
      return;
    }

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

  private watchHealth(): void {
    merge(of(0), autoRefreshTicks(of(HEALTH_SECONDS), this.document))
      .pipe(
        exhaustMap(() => this.health.check()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  // A new screen starts at its heading; filters and pages of the same screen keep the focus
  private moveFocusOnNavigation(): void {
    // The screen shown when the frame appears is not a change
    this.lastPath = this.router.url.split(/[?#]/)[0];
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        const path = event.urlAfterRedirects.split(/[?#]/)[0];
        const changed = path !== this.lastPath;
        this.lastPath = path;
        if (!changed) {
          return;
        }

        afterNextRender(
          () => {
            const main = this.content().nativeElement;
            const heading = main.querySelector<HTMLElement>('h1');
            const target = heading ?? main;
            target.setAttribute('tabindex', '-1');
            target.focus();
            this.announcement.set(
              `Pantalla: ${heading?.textContent.trim() ?? this.document.title}`,
            );
          },
          { injector: this.injector },
        );
      });
  }

  private closeMenuOnNavigation(): void {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.menuOpen.set(false);
      });

    // The menu must not leave the page inert when the window grows past the mobile width
    const view = this.document.defaultView;
    // Test environments have a window without media queries
    const media = typeof view?.matchMedia === 'function' ? view.matchMedia(MOBILE_QUERY) : null;
    const onChange = (): void => {
      this.menuOpen.set(false);
    };
    media?.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => media?.removeEventListener('change', onChange));
  }
}
