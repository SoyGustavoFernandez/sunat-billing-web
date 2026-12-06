import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { ShellComponent } from './shell.component';

const SYSTEM_URL = '/api/v1/admin/system';
const WARNING = 'No pude confirmar el entorno de SUNAT';

describe('ShellComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let host: HTMLElement;
  let context: ReturnType<typeof setupPortalTestBed>;
  let http: HttpTestingController;

  beforeEach(async () => {
    context = setupPortalTestBed({ session: '' });
    http = context.http;
    fixture = TestBed.createComponent(ShellComponent);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  // Errors travel through a promise before the screen updates
  async function answer(respond: (request: TestRequest) => void): Promise<void> {
    respond(http.expectOne(SYSTEM_URL));
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  it('signOut_ButtonPressed_ForgetsTheKeyAndReloadsAtLogin', async () => {
    await answer((request) => {
      request.flush({ environment: 'BETA', sandboxEnabled: true });
    });
    const button = [...host.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === 'Cerrar sesión',
    );

    button?.click();

    expect(context.navigation.reloadAtLogin).toHaveBeenCalledExactlyOnceWith('user');
    expect(context.store.length).toBe(0);
  });

  it('init_ValidSystem_ShowsTheEnvironmentWithoutWarning', async () => {
    await answer((request) => {
      request.flush({ environment: 'PROD', sandboxEnabled: false });
    });

    expect(host.textContent).toContain('SUNAT PROD');
    expect(host.textContent).not.toContain('Entorno desconocido');
    expect(host.textContent).not.toContain(WARNING);
  });

  it.each([
    [
      'NotFound',
      (request: TestRequest) => {
        request.flush('', { status: 404, statusText: 'Not Found' });
      },
    ],
    [
      'EmptyObject',
      (request: TestRequest) => {
        request.flush({});
      },
    ],
  ])('init_SystemNotConfirmed_WarnsTheEnvironmentIsUnknown %s', async (_name, respond) => {
    await answer(respond);

    expect(host.textContent).toContain('Entorno desconocido');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(WARNING);
    expect(host.textContent).not.toContain('SUNAT undefined');
  });
});
