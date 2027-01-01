import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { HealthStatus, ServiceState } from './health-status.service';

describe('HealthStatus', () => {
  let http: HttpTestingController;
  let status: HealthStatus;
  let answers: ServiceState[];

  beforeEach(() => {
    http = setupPortalTestBed({ session: '' }).http;
    status = TestBed.inject(HealthStatus);
    answers = [];
  });

  async function check(respond: (request: ReturnType<HttpTestingController['expectOne']>) => void) {
    status.check().subscribe((state) => answers.push(state));
    respond(http.expectOne('/health/live'));
    await new Promise((resolve) => setTimeout(resolve));
  }

  it('state_BeforeAnyCheck_IsChecking', () => {
    expect(status.state()).toBe('checking');
  });

  it('check_HealthyReport_SetsHealthy', async () => {
    await check((request) => {
      request.flush({ status: 'Healthy' });
    });

    expect(status.state()).toBe('healthy');
    expect(answers).toEqual(['healthy']);
  });

  it('check_UnhealthyReport_SetsUnhealthy', async () => {
    await check((request) => {
      request.flush({ status: 'Unhealthy' });
    });

    expect(status.state()).toBe('unhealthy');
  });

  it('check_ServiceUnavailableWithReport_IsAnUnhealthyApiNotAMissingOne', async () => {
    await check((request) => {
      request.flush({ status: 'Unhealthy' }, { status: 503, statusText: 'Service Unavailable' });
    });

    expect(status.state()).toBe('unhealthy');
  });

  it('check_NetworkFailure_SetsUnreachable', async () => {
    await check((request) => {
      request.error(new ProgressEvent('error'));
    });

    expect(status.state()).toBe('unreachable');
  });

  it('check_AnswerThatIsNotAReport_SetsUnreachable', async () => {
    await check((request) => {
      request.flush({ hello: 'world' });
    });

    expect(status.state()).toBe('unreachable');
  });

  it('check_AfterFailure_RecoversOnTheNextHealthyAnswer', async () => {
    await check((request) => {
      request.error(new ProgressEvent('error'));
    });
    await check((request) => {
      request.flush({ status: 'Healthy' });
    });

    expect(answers).toEqual(['unreachable', 'healthy']);
  });
});
