import { MockProvider } from 'ng-mocks';

import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { PLATFORM_ID, signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BYPASS_ERROR_INTERCEPTOR } from '@core/interceptors/error-interceptor.tokens';
import { UserSelectors } from '@core/store/user';

import { getDownloadCookieData } from '@testing/data/download-cookie/download-cookie.data';
import { provideOSFCore, provideOSFHttp } from '@testing/osf.testing.provider';
import { provideMockStore } from '@testing/providers/store-provider.mock';

import { DownloadCookieService } from './download-cookie.service';

describe('DownloadCookieService', () => {
  let service: DownloadCookieService;
  let httpMock: HttpTestingController;
  let isAuthenticatedSignal: WritableSignal<boolean>;
  let isUserLoadingSignal: WritableSignal<boolean>;

  const apiUrl = 'http://localhost:8000/_/download_cookie/';
  const oneHourRefreshDelayMs = 3600 * 1000 - 60_000;

  interface SetupOverrides {
    isBrowser?: boolean;
    isAuthenticated?: boolean;
    isLoading?: boolean;
  }

  function flushEffects(): void {
    TestBed.flushEffects();
  }

  function expectCookieRequest(): TestRequest {
    const req = httpMock.expectOne(apiUrl);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(BYPASS_ERROR_INTERCEPTOR)).toBe(true);
    return req;
  }

  function setup(overrides: SetupOverrides = {}): void {
    isAuthenticatedSignal = signal(overrides.isAuthenticated ?? false);
    isUserLoadingSignal = signal(overrides.isLoading ?? false);

    TestBed.configureTestingModule({
      providers: [
        provideOSFCore(),
        provideOSFHttp(),
        MockProvider(PLATFORM_ID, overrides.isBrowser === false ? 'server' : 'browser'),
        provideMockStore({
          signals: [
            { selector: UserSelectors.isAuthenticated, value: isAuthenticatedSignal },
            { selector: UserSelectors.getCurrentUserLoading, value: isUserLoadingSignal },
          ],
        }),
      ],
    });

    service = TestBed.inject(DownloadCookieService);
    httpMock = TestBed.inject(HttpTestingController);
  }

  afterEach(() => {
    httpMock.verify();
    vi.useRealTimers();
  });

  it('should not request a download cookie before initialize', () => {
    setup();
    flushEffects();
    httpMock.expectNone(apiUrl);
  });

  it('should not request a download cookie on the server', () => {
    setup({ isBrowser: false });
    service.initialize();
    flushEffects();
    httpMock.expectNone(apiUrl);
  });

  it('should not request a download cookie while the user is loading', () => {
    setup({ isLoading: true });
    service.initialize();
    flushEffects();
    httpMock.expectNone(apiUrl);
  });

  it('should not request a download cookie for authenticated users', () => {
    setup({ isAuthenticated: true });
    service.initialize();
    flushEffects();
    httpMock.expectNone(apiUrl);
  });

  it('should GET /_/download_cookie/ with the error interceptor bypassed for anonymous users', () => {
    setup();
    service.initialize();
    flushEffects();

    expectCookieRequest().flush(getDownloadCookieData());
  });

  it('should start refreshing after user loading finishes as anonymous', () => {
    setup({ isLoading: true });
    service.initialize();
    flushEffects();
    httpMock.expectNone(apiUrl);

    isUserLoadingSignal.set(false);
    flushEffects();

    expectCookieRequest().flush(getDownloadCookieData());
  });

  it('should stop refreshing when the user becomes authenticated', () => {
    vi.useFakeTimers();
    setup();
    service.initialize();
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());

    isAuthenticatedSignal.set(true);
    flushEffects();

    vi.advanceTimersByTime(oneHourRefreshDelayMs);
    flushEffects();
    httpMock.expectNone(apiUrl);
  });

  it('should refresh again after expires_in minus one minute', () => {
    vi.useFakeTimers();
    setup();
    service.initialize();
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());

    vi.advanceTimersByTime(oneHourRefreshDelayMs - 1);
    flushEffects();
    httpMock.expectNone(apiUrl);

    vi.advanceTimersByTime(1);
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());
  });

  it('should fall back to a one-minute delay when expires_in is missing', () => {
    vi.useFakeTimers();
    setup();
    service.initialize();
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData({ expires_in: 0 }));

    vi.advanceTimersByTime(60_000 - 1);
    flushEffects();
    httpMock.expectNone(apiUrl);

    vi.advanceTimersByTime(1);
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());
  });

  it('should retry failed requests with backoff and then succeed', () => {
    vi.useFakeTimers();
    setup();
    service.initialize();
    flushEffects();

    expectCookieRequest().flush(null, { status: 500, statusText: 'Server Error' });

    vi.advanceTimersByTime(60_000);
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());
  });

  it('should refresh when the tab becomes visible after the refresh is overdue', () => {
    vi.useFakeTimers();
    setup();
    service.initialize();
    flushEffects();
    expectCookieRequest().flush(getDownloadCookieData());

    vi.setSystemTime(Date.now() + oneHourRefreshDelayMs);
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    flushEffects();

    expectCookieRequest().flush(getDownloadCookieData());
  });
});
