import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, interval, take } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { canChooseApi } from '../../core/config/api-base-url';
import { safeReturnUrl } from '../../core/auth/return-url';
import { ApiError } from '../../core/errors/api-error';
import { BrandComponent } from '../../shared/brand/brand.component';
import { KompilaFooterComponent } from '../../shared/ui/kompila-footer.component';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, BrandComponent, KompilaFooterComponent],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly keyInput = viewChild.required<ElementRef<HTMLInputElement>>('keyInput');

  protected readonly form = inject(NonNullableFormBuilder).group({
    apiBaseUrl: [''],
    platformKey: ['', Validators.required],
  });

  protected readonly apiEditable = canChooseApi(inject(DOCUMENT).location.hostname);
  protected readonly keyVisible = signal(false);
  protected readonly busy = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly waitSeconds = signal(0);
  protected readonly waitTotal = signal(0);
  protected readonly blocked = computed(() => this.busy() || this.waitSeconds() > 0);
  protected readonly sessionExpired =
    this.route.snapshot.queryParamMap.get('reason') === 'invalid-key';

  protected get platformKeyMissing(): boolean {
    return this.submitted() && this.form.controls.platformKey.value.trim() === '';
  }

  protected toggleKey(): void {
    this.keyVisible.update((value) => !value);
  }

  protected submit(): void {
    this.submitted.set(true);
    const { platformKey, apiBaseUrl } = this.form.getRawValue();
    if (this.blocked()) {
      return;
    }

    if (platformKey.trim() === '') {
      this.errorMessage.set(null);
      this.focusKey();
      return;
    }

    this.keyVisible.set(false);
    this.busy.set(true);
    this.errorMessage.set(null);
    this.auth
      .login(platformKey, apiBaseUrl)
      .pipe(
        finalize(() => {
          this.busy.set(false);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          // Cleared first, otherwise the emptied form shows as missing the key
          this.submitted.set(false);
          this.form.reset();
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          void this.router.navigateByUrl(safeReturnUrl(returnUrl));
        },
        error: (error: unknown) => {
          this.fail(error);
        },
      });
  }

  private fail(error: unknown): void {
    if (!(error instanceof ApiError)) {
      this.errorMessage.set('No pude iniciar la sesión.');
      return;
    }

    if (error.kind === 'rate-limited') {
      // Zero or a date already past still has to tell the person what happened
      this.countDown(Math.max(1, error.retryAfterSeconds ?? 60));
      return;
    }

    // A rejected key is not kept in the form, every retry counts against the limit of the API
    if (error.kind === 'unauthorized') {
      this.submitted.set(false);
      this.form.controls.platformKey.reset();
      this.focusKey();
    }

    this.errorMessage.set(error.message);
  }

  private focusKey(): void {
    this.keyInput().nativeElement.focus();
  }

  private countDown(seconds: number): void {
    this.waitTotal.set(seconds);
    this.waitSeconds.set(seconds);
    interval(1000)
      .pipe(take(seconds), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.waitSeconds.update((left) => left - 1);
      });
  }
}
