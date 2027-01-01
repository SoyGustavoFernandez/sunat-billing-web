import { TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { HealthStatus } from '../../core/health/health-status.service';
import { HealthPage } from './health.page';

describe('HealthPage', () => {
  it('refresh_DatabaseDown_ShowsItWithoutChangingTheLivenessOfTheFrame', async () => {
    const { http } = setupPortalTestBed({ session: '' });
    const fixture = TestBed.createComponent(HealthPage);
    fixture.detectChanges();

    http.expectOne('/health/live').flush({ status: 'Healthy' });
    http
      .expectOne('/health')
      .flush({ status: 'Unhealthy' }, { status: 503, statusText: 'Service Unavailable' });
    http.expectOne('/api/v1/admin/system').flush({ environment: 'BETA', sandboxEnabled: true });
    await fixture.whenStable();

    const badges = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll(
        'section[aria-labelledby="health-title"] .badge',
      ),
    ].map((badge) => badge.textContent.trim());
    expect(badges).toEqual(['Con fallos', 'Operativa']);
    expect(TestBed.inject(HealthStatus).state()).toBe('healthy');
  });
});
