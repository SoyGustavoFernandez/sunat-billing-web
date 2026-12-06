import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { setupPortalTestBed } from '../testing/portal-testbed';
import { routes } from './app.routes';
import { NAVIGATION_ITEMS } from './core/layout/navigation-items';

describe('application routes', () => {
  it('routes_Anonymous_EveryScreenLeadsToLogin', async () => {
    setupPortalTestBed({ routes });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/documents');

    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fdocuments');
  });

  it.each(NAVIGATION_ITEMS)(
    'routes_SignedIn_NavigationItemRendersItsScreen $path',
    async ({ path }) => {
      const { http } = setupPortalTestBed({ session: '', routes });
      const harness = await RouterTestingHarness.create();

      await harness.navigateByUrl(path);
      // The shell asks once; only the health screen asks a second time, on purpose
      const requests = http.match('/api/v1/admin/system');
      expect(requests).toHaveLength(path === '/service-health' ? 2 : 1);
      requests.forEach((request) => {
        request.flush({ environment: 'BETA', sandboxEnabled: true });
      });
      await harness.fixture.whenStable();

      const screen = harness.routeNativeElement;
      expect(TestBed.inject(Router).url).toBe(path);
      expect(screen?.querySelector('main h1')?.textContent).toBeTruthy();
      expect(screen?.textContent).toContain('SUNAT BETA');
    },
  );
});
