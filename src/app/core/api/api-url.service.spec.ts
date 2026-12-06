import { TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { ApiUrl } from './api-url.service';

describe('ApiUrl', () => {
  function build(): ApiUrl {
    setupPortalTestBed({ session: 'http://localhost:5080' });
    return TestBed.inject(ApiUrl);
  }

  it('of_Parameter_IsEncodedAsOneSegment', () => {
    const url = build();

    expect(url.of`/api/v1/admin/documents/${'a/b?c'}/pdf`).toBe(
      'http://localhost:5080/api/v1/admin/documents/a%2Fb%3Fc/pdf',
    );
    expect(url.of`/api/v1/admin/documents/${'...'}`).toContain('/documents/...');
  });

  it.each(['', '.', '..'])('of_ParameterThatChangesThePath_Throws "%s"', (parameter) => {
    const url = build();

    expect(() => url.of`/api/v1/admin/documents/${parameter}/retry`).toThrow('Invalid path');
  });
});
