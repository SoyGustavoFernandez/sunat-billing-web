import { TestBed } from '@angular/core/testing';
import { NotificationCenterComponent } from '../../shared/components/notification-center/notification-center.component';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('notify_SameMessageTwice_ShowsItOnce', () => {
    const service = TestBed.inject(NotificationService);

    const first = service.error('Falló');
    const second = service.error('Falló');

    expect(second).toBe(first);
    expect(service.notifications()).toHaveLength(1);
  });

  it('notify_Success_ExpiresButErrorStays', () => {
    vi.useFakeTimers();
    const service = TestBed.inject(NotificationService);

    service.success('Guardado');
    service.error('Falló');
    vi.advanceTimersByTime(60_000);

    expect(service.notifications().map((item) => item.level)).toEqual(['error']);
  });

  it('notify_ManyMessages_KeepsOnlyTheNewestOnes', () => {
    const service = TestBed.inject(NotificationService);

    for (let index = 1; index <= 6; index++) {
      service.error(`Falla ${String(index)}`);
    }

    expect(service.notifications()).toHaveLength(4);
    expect(service.notifications()[0]?.message).toBe('Falla 3');
  });

  it('center_Messages_AreAnnouncedInLiveRegionsAndCanBeClosed', async () => {
    const fixture = TestBed.createComponent(NotificationCenterComponent);
    const service = TestBed.inject(NotificationService);
    const host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(host.querySelector('[aria-live="assertive"]')).not.toBeNull();
    expect(host.querySelector('[aria-live="polite"]')).not.toBeNull();

    service.error('Sin conexión');
    service.info('Listo');
    await fixture.whenStable();

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Sin conexión');
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Listo');

    host.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
    expect(service.notifications().map((item) => item.message)).toEqual(['Listo']);
  });
});
