import { DOCUMENT, Injector, runInInjectionContext } from '@angular/core';
import { BrowserNavigation } from './browser-navigation.service';

describe('BrowserNavigation', () => {
  function build(baseURI: string) {
    const replace = vi.fn();
    const document = { baseURI, defaultView: { location: { replace } } };
    const injector = Injector.create({ providers: [{ provide: DOCUMENT, useValue: document }] });
    const navigation = runInInjectionContext(injector, () => new BrowserNavigation());
    return { navigation, replace };
  }

  it('reloadAtLogin_UserLogout_ReplacesThePageWithLogin', () => {
    const { navigation, replace } = build('http://localhost:8081/');

    navigation.reloadAtLogin('user');

    expect(replace).toHaveBeenCalledExactlyOnceWith('http://localhost:8081/login');
  });

  it('reloadAtLogin_RejectedKey_AddsTheReasonUnderTheBasePath', () => {
    const { navigation, replace } = build('https://portal.example.test/billing/');

    navigation.reloadAtLogin('invalid-key');

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      'https://portal.example.test/billing/login?reason=invalid-key',
    );
  });
});
