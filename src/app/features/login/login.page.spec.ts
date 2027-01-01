import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { FAKE_KEY, setupPortalTestBed } from '../../../testing/portal-testbed';
import { LoginPage } from './login.page';

const SYSTEM_URL = '/api/v1/admin/system';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    ({ http } = setupPortalTestBed());
    fixture = TestBed.createComponent(LoginPage);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  function input(id: string): HTMLInputElement {
    const element = host.querySelector<HTMLInputElement>(`#${id}`);
    if (element === null) {
      throw new Error(`Missing input ${id}`);
    }

    return element;
  }

  async function submit(value: string): Promise<void> {
    input('platformKey').value = value;
    input('platformKey').dispatchEvent(new Event('input'));
    host.querySelector<HTMLFormElement>('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  // The error travels through a promise before the screen updates
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  it('render_LocalPortal_OffersTheApiAddress', () => {
    expect(host.querySelector('#apiBaseUrl')).not.toBeNull();
  });

  it('reveal_Pressed_ShowsTheKeyUntilItIsSubmitted', async () => {
    const reveal = host.querySelector<HTMLButtonElement>('button[aria-label="Mostrar la clave"]');

    reveal?.click();
    await fixture.whenStable();
    const shown = input('platformKey').type;
    await submit(FAKE_KEY);
    http.expectOne(SYSTEM_URL);

    expect(shown).toBe('text');
    expect(input('platformKey').type).toBe('password');
  });

  it('render_KeyField_IsAPasswordWithoutAutocomplete', () => {
    expect(input('platformKey').type).toBe('password');
    expect(input('platformKey').autocomplete).toBe('off');
  });

  function alertTexts(): string[] {
    return [...host.querySelectorAll('[role="alert"]')]
      .map((element) => element.textContent.trim())
      .filter((text) => text !== '');
  }

  function rateLimited(retryAfter: string): void {
    http
      .expectOne(SYSTEM_URL)
      .flush(
        {},
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': retryAfter } },
      );
  }

  it('render_KeyField_IsRequiredAndItsErrorRegionIsAlreadyThere', () => {
    expect(input('platformKey').required).toBe(true);
    expect(host.querySelector('#platformKeyError')?.getAttribute('role')).toBe('alert');
    expect(alertTexts()).toEqual([]);
  });

  it('submit_EmptyKey_AnnouncesErrorAndFocusesTheFieldWithoutRequest', async () => {
    await submit('');

    expect(alertTexts()).toEqual(['Ingresa la clave de plataforma.']);
    expect(document.activeElement).toBe(input('platformKey'));
    expect(input('platformKey').getAttribute('aria-invalid')).toBe('true');
    http.expectNone(SYSTEM_URL);
  });

  it('submit_AcceptedKey_NavigatesHomeWithoutLeavingAnError', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await submit(FAKE_KEY);
    http.expectOne(SYSTEM_URL).flush({ environment: 'BETA', sandboxEnabled: true });
    await settle();

    expect(navigate).toHaveBeenCalledWith('/');
    expect(host.textContent).not.toContain('Ingresa la clave de plataforma.');
  });

  it('submit_RejectedKey_ShowsErrorAndClearsTheField', async () => {
    await submit(FAKE_KEY);
    http
      .expectOne(SYSTEM_URL)
      .flush({ code: 'Auth.PlatformKey.Invalid' }, { status: 401, statusText: 'Unauthorized' });
    await settle();

    expect(alertTexts()).toEqual([expect.stringContaining('no es válida')]);
    expect(input('platformKey').value).toBe('');
    expect(document.activeElement).toBe(input('platformKey'));
  });

  it('submit_RateLimited_ShowsTheWaitAndDisablesTheButton', async () => {
    await submit(FAKE_KEY);
    rateLimited('60');
    await settle();

    expect(alertTexts()).toEqual([expect.stringContaining('60 s')]);
    expect(host.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);

    await submit(FAKE_KEY);
    http.expectNone(SYSTEM_URL);
  });

  it('countdown_Ticking_LeavesTheAlertUntouched', async () => {
    await submit(FAKE_KEY);
    rateLimited('60');
    await settle();
    const announced = alertTexts();

    await new Promise((resolve) => setTimeout(resolve, 1100));
    await fixture.whenStable();

    expect(alertTexts()).toEqual(announced);
    const countdown = host.querySelector('.login__countdown');
    expect(countdown?.textContent).toContain('59 s');
    expect(countdown?.closest('[role], [aria-live]')).toBeNull();
  });

  it.each(['0', 'Wed, 01 Jan 2020 00:00:00 GMT'])(
    'submit_RateLimitedWithNoWaitLeft_StillTellsThePerson %s',
    async (retryAfter) => {
      await submit(FAKE_KEY);
      rateLimited(retryAfter);
      await settle();

      expect(alertTexts()).toEqual([expect.stringContaining('1 s')]);
    },
  );
});
