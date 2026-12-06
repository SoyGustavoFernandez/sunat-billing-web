import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { setupPortalTestBed } from '../../../testing/portal-testbed';
import { ObjectUrls } from '../../shared/services/object-urls.service';
import { PdfViewerComponent } from './pdf-viewer.component';

const ID = '22222222-2222-2222-2222-222222222222';
const URL_OF_PDF = `/api/v1/admin/documents/${ID}/pdf`;

describe('PdfViewerComponent', () => {
  let fixture: ComponentFixture<PdfViewerComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let createUrl: ReturnType<typeof vi.fn<ObjectUrls['create']>>;
  let revokeUrl: ReturnType<typeof vi.fn<ObjectUrls['revoke']>>;

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function open(canEmbed = true): Promise<void> {
    Object.defineProperty(navigator, 'pdfViewerEnabled', { configurable: true, value: canEmbed });
    http = setupPortalTestBed({ session: '' }).http;
    let created = 0;
    createUrl = vi.fn<ObjectUrls['create']>(() => `blob:test/${String(++created)}`);
    revokeUrl = vi.fn<ObjectUrls['revoke']>();
    const urls = TestBed.inject(ObjectUrls);
    urls.create = createUrl;
    urls.revoke = revokeUrl;
    fixture = TestBed.createComponent(PdfViewerComponent);
    fixture.componentRef.setInput('documentId', ID);
    fixture.componentRef.setInput('name', 'F001-1');
    host = fixture.nativeElement as HTMLElement;
    await settle();
  }

  function pdfRequest(): TestRequest {
    return http.expectOne((request) => request.url === URL_OF_PDF);
  }

  async function answer(request: TestRequest): Promise<void> {
    request.flush(new Blob(['%PDF-1.4'], { type: 'text/html' }));
    await settle();
  }

  async function choose(format: string): Promise<void> {
    host.querySelector<HTMLInputElement>(`input[value="${format}"]`)?.click();
    await settle();
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'pdfViewerEnabled');
  });

  it('load_Answer_FramesABlobForcedToPdf', async () => {
    await open();
    const request = pdfRequest();
    expect(request.request.params.get('format')).toBe('a4');

    await answer(request);

    expect(host.querySelector('iframe')?.getAttribute('src')).toBe('blob:test/1');
    expect(createUrl.mock.calls[0][0].type).toBe('application/pdf');
  });

  it('choose_AnotherFormatWhileLoading_CancelsThePreviousRequest', async () => {
    await open();
    const first = pdfRequest();

    await choose('ticket80');

    const second = pdfRequest();
    expect(first.cancelled).toBe(true);
    expect(second.request.params.get('format')).toBe('ticket80');
    await answer(second);
    expect(createUrl).toHaveBeenCalledOnce();
  });

  it('choose_AnotherFormatAfterLoading_RevokesTheShownUrl', async () => {
    await open();
    await answer(pdfRequest());

    await choose('ticket58');

    expect(revokeUrl).toHaveBeenCalledExactlyOnceWith('blob:test/1');
    expect(host.querySelector('iframe')).toBeNull();
    await answer(pdfRequest());
    expect(host.querySelector('iframe')?.getAttribute('src')).toBe('blob:test/2');
  });

  it('destroy_WithAFileShown_RevokesItsUrl', async () => {
    await open();
    await answer(pdfRequest());

    fixture.destroy();

    expect(revokeUrl).toHaveBeenCalledExactlyOnceWith('blob:test/1');
  });

  it('load_Failure_ShowsTheErrorAndRetries', async () => {
    await open();

    pdfRequest().flush(new Blob(['{"code":"Document.NotFound"}']), {
      status: 404,
      statusText: 'Not Found',
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await settle();

    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(host.querySelector('iframe')).toBeNull();
    [...host.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Reintentar')
      ?.click();
    await settle();
    await answer(pdfRequest());
    expect(host.querySelector('iframe')).not.toBeNull();
  });

  it('load_BrowserWithoutPdfViewer_OffersOnlyTheDownload', async () => {
    await open(false);

    await answer(pdfRequest());

    expect(host.querySelector('iframe')).toBeNull();
    expect(host.textContent).toContain('descárgalo');
  });
});
