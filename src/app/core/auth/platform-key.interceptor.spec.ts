import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FAKE_KEY, setupPortalTestBed } from '../../../testing/portal-testbed';

const API = 'https://api.example.test';

function send(method: string, url: string) {
  TestBed.inject(HttpClient).request(method, url).subscribe();
  return TestBed.inject(HttpTestingController).expectOne(url).request;
}

describe('platformKeyInterceptor', () => {
  it.each([
    ['GET', `${API}/api/v1/admin/system`],
    ['PUT', `${API}/api/v1/admin/tenants/1/credentials`],
    ['POST', `${API}/api/v1/tenants`],
  ])('intercept_PlatformRoute_AddsKeyAndForbidsRedirects %s %s', (method, url) => {
    setupPortalTestBed({ session: API });

    const request = send(method, url);

    expect(request.headers.get('X-Platform-Key')).toBe(FAKE_KEY);
    expect(request.redirect).toBe('error');
    expect(request.urlWithParams).not.toContain(FAKE_KEY);
  });

  it.each([
    'https://attacker.example.test/api/v1/admin/system',
    'https://api.example.test.attacker.example.test/api/v1/admin/system',
    'https://api.example.test:8443/api/v1/admin/system',
    'http://api.example.test/api/v1/admin/system',
    'https://someone@api.example.test/api/v1/admin/system',
    '//attacker.example.test/api/v1/admin/system',
    '/api/v1/admin/system',
  ])('intercept_OtherOrigin_NeverLeaksTheKey %s', (url) => {
    setupPortalTestBed({ session: API });

    const request = send('GET', url);

    expect(request.headers.has('X-Platform-Key')).toBe(false);
  });

  it.each([
    ['GET', `${API}/health`],
    ['GET', `${API}/api/v1/tenants`],
    ['GET', `${API}/api/v1/documents`],
    ['POST', `${API}/api/v1/tenants/me`],
    ['GET', `${API}/api/v1/admin/../documents`],
    ['GET', `${API}/api/v1/admin/%2e%2e/documents`],
  ])('intercept_RouteThatDoesNotNeedIt_SendsNoKey %s %s', (method, url) => {
    setupPortalTestBed({ session: API });

    expect(send(method, url).headers.has('X-Platform-Key')).toBe(false);
  });

  it('intercept_SameOriginSession_AddsKeyToRelativeAdminRoute', () => {
    setupPortalTestBed({ session: '' });

    expect(send('GET', '/api/v1/admin/system').headers.get('X-Platform-Key')).toBe(FAKE_KEY);
  });

  it('intercept_SameOriginSession_NeverLeaksTheKeyToAnotherHost', () => {
    setupPortalTestBed({ session: '' });

    const request = send('GET', `${API}/api/v1/admin/system`);

    expect(request.headers.has('X-Platform-Key')).toBe(false);
  });

  it('intercept_BaseUrlWithPath_OnlyMatchesUnderThatPath', () => {
    setupPortalTestBed({ session: `${API}/billing` });

    expect(send('GET', `${API}/billing/api/v1/admin/system`).headers.has('X-Platform-Key')).toBe(
      true,
    );
    expect(send('GET', `${API}/other/api/v1/admin/system`).headers.has('X-Platform-Key')).toBe(
      false,
    );
  });

  it('intercept_SignedOut_SendsNoKey', () => {
    setupPortalTestBed();

    expect(send('GET', '/api/v1/admin/system').headers.has('X-Platform-Key')).toBe(false);
  });
});
