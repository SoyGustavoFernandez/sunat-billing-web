import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { authGuard } from './auth.guard';
import { guestGuard } from './guest.guard';
import { safeReturnUrl } from './return-url';

function run(guard: typeof authGuard, url: string) {
  return TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

function serialized(result: unknown): string {
  expect(result).toBeInstanceOf(UrlTree);
  return TestBed.inject(Router).serializeUrl(result as UrlTree);
}

describe('authGuard', () => {
  it('authGuard_Anonymous_RedirectsToLoginKeepingTheDestination', () => {
    setupPortalTestBed();

    expect(serialized(run(authGuard, '/documents?page=2'))).toBe(
      '/login?returnUrl=%2Fdocuments%3Fpage%3D2',
    );
  });

  it('authGuard_AnonymousAtRoot_RedirectsToPlainLogin', () => {
    setupPortalTestBed();

    expect(serialized(run(authGuard, '/'))).toBe('/login');
  });

  it('authGuard_SignedIn_Allows', () => {
    setupPortalTestBed({ session: '' });

    expect(run(authGuard, '/documents')).toBe(true);
  });

  it('guestGuard_Anonymous_Allows', () => {
    setupPortalTestBed();

    expect(run(guestGuard, '/login')).toBe(true);
  });

  it('guestGuard_SignedIn_RedirectsHome', () => {
    setupPortalTestBed({ session: '' });

    expect(serialized(run(guestGuard, '/login'))).toBe('/');
  });
});

describe('safeReturnUrl', () => {
  it.each([
    [null, '/'],
    ['/documents?page=2', '/documents?page=2'],
    ['https://attacker.example.test', '/'],
    ['//attacker.example.test', '/'],
    ['/\\attacker.example.test', '/'],
    ['documents', '/'],
    ['/login?returnUrl=/login', '/'],
  ])('safeReturnUrl_Candidate_StaysInsideThePortal "%s"', (candidate, expected) => {
    expect(safeReturnUrl(candidate)).toBe(expected);
  });
});
