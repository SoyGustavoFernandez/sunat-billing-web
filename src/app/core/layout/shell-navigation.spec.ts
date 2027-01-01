import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { ShellComponent } from './shell.component';

@Component({ selector: 'app-first', template: '<h1>Primera</h1><input id="filter" />' })
class FirstComponent {}

@Component({ selector: 'app-second', template: '<h1>Segunda pantalla</h1>' })
class SecondComponent {}

@Component({ selector: 'app-bare', template: '<p>Sin título</p>' })
class BareComponent {}

const SYSTEM_URL = '/api/v1/admin/system';

describe('ShellComponent navigation', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let host: HTMLElement;
  let http: ReturnType<typeof setupPortalTestBed>['http'];

  async function open(answer?: { environment: string; sandboxEnabled: boolean }): Promise<void> {
    http = setupPortalTestBed({
      session: '',
      routes: [
        { path: 'first', component: FirstComponent },
        { path: 'second', component: SecondComponent },
        { path: 'bare', component: BareComponent },
      ],
    }).http;
    fixture = TestBed.createComponent(ShellComponent);
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    await fixture.whenStable();
    const request = http.expectOne(SYSTEM_URL);
    if (answer) {
      request.flush(answer);
    } else {
      request.flush('', { status: 404, statusText: 'Not Found' });
    }

    await settle();
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function go(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    await settle();
  }

  function links(): string[] {
    return [...host.querySelectorAll('nav a')].map((link) => link.textContent.trim());
  }

  afterEach(() => {
    host.remove();
  });

  describe('sandbox entry', () => {
    it('menu_BetaEnvironment_ListsTheSandbox', async () => {
      await open({ environment: 'BETA', sandboxEnabled: true });

      expect(links()).toContain('Emisor de pruebas');
      expect(links()).toHaveLength(7);
    });

    it('menu_ProdEnvironment_HidesTheSandbox', async () => {
      await open({ environment: 'PROD', sandboxEnabled: false });

      expect(links()).not.toContain('Emisor de pruebas');
      expect(links()).toHaveLength(6);
    });

    it('menu_EnvironmentUnknown_HidesTheSandbox', async () => {
      await open();

      expect(links()).not.toContain('Emisor de pruebas');
    });
  });

  describe('change of screen', () => {
    it('navigate_OtherScreen_FocusesItsHeadingAndAnnouncesIt', async () => {
      await open({ environment: 'BETA', sandboxEnabled: true });

      await go('/first');
      await go('/second');

      const heading = host.querySelector('main h1');
      expect(heading?.textContent).toBe('Segunda pantalla');
      expect(document.activeElement).toBe(heading);
      expect(heading?.getAttribute('tabindex')).toBe('-1');
      expect(host.querySelector('p[aria-live="polite"]')?.textContent).toContain(
        'Segunda pantalla',
      );
    });

    it('navigate_ScreenWithoutHeading_FocusesTheContentArea', async () => {
      await open({ environment: 'BETA', sandboxEnabled: true });
      await go('/first');

      await go('/bare');

      expect(document.activeElement).toBe(host.querySelector('main'));
    });

    it('navigate_OnlyTheQueryChanges_KeepsTheFocusWhereItWas', async () => {
      await open({ environment: 'BETA', sandboxEnabled: true });
      await go('/first');
      const filter = host.querySelector<HTMLInputElement>('#filter');
      filter?.focus();

      await go('/first?page=2');

      expect(document.activeElement).toBe(filter);
    });
  });
});
