import { Store } from '@ngxs/store';

import { MockProvider } from 'ng-mocks';

import { firstValueFrom, of, throwError } from 'rxjs';

import { Mock } from 'vitest';

import { PLATFORM_ID, RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { WINDOW } from '@core/provider/window.provider';
import { RedirectApiService } from '@core/services/redirect-api.service';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CurrentResourceSelectors, GetResource } from '@osf/shared/stores/current-resource';

import { RedirectApiServiceMock, RedirectApiServiceMockType } from '@testing/providers/redirect-api.service.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import {
  BaseSetupOverrides,
  mergeSignalOverrides,
  provideMockStore,
  SignalOverride,
} from '@testing/providers/store-provider.mock';
import { WindowMock, WindowMockType } from '@testing/providers/window.provider.mock';

import { RedirectLinkService } from './redirect-link.service';

interface SetupOverrides extends BaseSetupOverrides {
  platformId?: string;
  responseInit?: ResponseInit;
}

describe('RedirectLinkService', () => {
  const REDIRECT_URL = 'https://example.org/redirect';
  const RESOURCE_ID = 'resource-123';
  const PROVIDER_ID = 'provider-123';
  const FILE_ID = 'file-id-123';
  const FILE_GUID = 'file-guid-123';
  const redirectTree = { redirect: true } as unknown as UrlTree;

  let service: RedirectLinkService;
  let store: Store;
  let router: RouterMockType;
  let redirectApiService: RedirectApiServiceMockType;
  let windowMock: WindowMockType;

  function createResource(overrides: Partial<CurrentResource> = {}): CurrentResource {
    return {
      id: RESOURCE_ID,
      type: 'nodes',
      permissions: [],
      redirectAutomatically: false,
      redirectUrl: REDIRECT_URL,
      ...overrides,
    };
  }

  function setup(overrides: SetupOverrides = {}) {
    const defaultSelectors: SignalOverride[] = [
      { selector: CurrentResourceSelectors.getCurrentResource, value: createResource() },
    ];
    const selectors = mergeSignalOverrides(defaultSelectors, overrides.selectorOverrides).map(
      ({ selector, value }) => ({ selector, value })
    );

    redirectApiService = RedirectApiServiceMock.create()
      .withFileRedirectInfo({
        id: FILE_GUID,
        redirectUrl: REDIRECT_URL,
        redirectAutomatically: false,
      })
      .withProviderRedirectInfo({
        id: PROVIDER_ID,
        redirectUrl: REDIRECT_URL,
        redirectAutomatically: false,
      })
      .build();
    windowMock = WindowMock.simple();
    router = RouterMockBuilder.create()
      .withCreateUrlTree(vi.fn(() => redirectTree))
      .withCurrentNavigationQueryParams({ view_only: 'token' })
      .build();

    TestBed.configureTestingModule({
      providers: [
        RedirectLinkService,
        provideMockStore({ selectors }),
        MockProvider(Router, router),
        MockProvider(WINDOW, windowMock as unknown as Window),
        MockProvider(PLATFORM_ID, overrides.platformId ?? 'browser'),
        { provide: RESPONSE_INIT, useValue: overrides.responseInit ?? {} },
        ...(overrides.responseInit ? [{ provide: RESPONSE_INIT, useValue: overrides.responseInit }] : []),
        MockProvider(RedirectApiService, redirectApiService),
      ],
    });

    service = TestBed.inject(RedirectLinkService);
    store = TestBed.inject(Store);
  }

  it('creates a landing UrlTree when the resource has a redirectUrl', async () => {
    setup();

    const result = await firstValueFrom(service.interceptResource(RESOURCE_ID));

    expect(result).toBe(redirectTree);
    expect(store.dispatch).toHaveBeenCalledWith(new GetResource(RESOURCE_ID));
    expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', RESOURCE_ID], {
      queryParams: { view_only: 'token' },
    });
  });

  it('allows the resource route when there is no redirectUrl', async () => {
    setup({
      selectorOverrides: [
        {
          selector: CurrentResourceSelectors.getCurrentResource,
          value: createResource({ redirectUrl: undefined }),
        },
      ],
    });

    const result = await firstValueFrom(service.interceptResource(RESOURCE_ID));

    expect(result).toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('allows the resource route when the loaded resource id does not match', async () => {
    setup({
      selectorOverrides: [
        {
          selector: CurrentResourceSelectors.getCurrentResource,
          value: createResource({ id: 'other-id' }),
        },
      ],
    });

    const result = await firstValueFrom(service.interceptResource(RESOURCE_ID));

    expect(result).toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('fails open when resource loading errors', async () => {
    setup();
    (store.dispatch as Mock).mockReturnValueOnce(throwError(() => new Error('request failed')));

    const result = await firstValueFrom(service.interceptResource(RESOURCE_ID));

    expect(result).toBe(true);
  });

  it('creates a provider landing UrlTree when redirectUrl is present', async () => {
    setup();

    const result = await firstValueFrom(service.interceptProvider(RedirectProviderType.Preprints, PROVIDER_ID));

    expect(result).toBe(redirectTree);
    expect(redirectApiService.getProviderRedirectInfo).toHaveBeenCalledWith(
      RedirectProviderType.Preprints,
      PROVIDER_ID
    );
    expect(router.createUrlTree).toHaveBeenCalledWith(
      ['/redirect/provider', RedirectProviderType.Preprints, PROVIDER_ID],
      { queryParams: { view_only: 'token' } }
    );
  });

  it('allows the provider route when there is no redirectUrl', async () => {
    setup();
    redirectApiService.getProviderRedirectInfo.mockReturnValueOnce(
      of({ id: PROVIDER_ID, redirectUrl: undefined, redirectAutomatically: false })
    );

    const result = await firstValueFrom(service.interceptProvider(RedirectProviderType.Preprints, PROVIDER_ID));

    expect(result).toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('fails open when provider lookup errors', async () => {
    setup();
    redirectApiService.getProviderRedirectInfo.mockReturnValueOnce(throwError(() => new Error('request failed')));

    const result = await firstValueFrom(service.interceptProvider(RedirectProviderType.Preprints, PROVIDER_ID));

    expect(result).toBe(true);
  });

  it('creates a landing UrlTree using the file guid', async () => {
    setup();

    const result = await firstValueFrom(service.interceptFileById(FILE_ID));

    expect(result).toBe(redirectTree);
    expect(redirectApiService.getFileRedirectInfo).toHaveBeenCalledWith(FILE_ID);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', FILE_GUID], {
      queryParams: { view_only: 'token' },
    });
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('allows the file route when file redirect info is null', async () => {
    setup();
    redirectApiService.getFileRedirectInfo.mockReturnValueOnce(of(null));

    const result = await firstValueFrom(service.interceptFileById(FILE_ID));

    expect(result).toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('fails open when file lookup errors', async () => {
    setup();
    redirectApiService.getFileRedirectInfo.mockReturnValueOnce(throwError(() => new Error('request failed')));

    const result = await firstValueFrom(service.interceptFileById(FILE_ID));

    expect(result).toBe(true);
  });

  it('stores softRedirectUrl for resource landing when auto-redirect is off', async () => {
    setup();

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(true);
    expect(service.consumePageRedirectUrl()).toBe(REDIRECT_URL);
    expect(service.consumePageRedirectUrl()).toBeNull();
    expect(windowMock.location.replace).not.toHaveBeenCalled();
  });

  it('hard-redirects on resource landing when auto-redirect is on', async () => {
    setup({
      selectorOverrides: [
        {
          selector: CurrentResourceSelectors.getCurrentResource,
          value: createResource({ redirectUrl: REDIRECT_URL, redirectAutomatically: true }),
        },
      ],
    });

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(false);
    expect(windowMock.location.replace).toHaveBeenCalledWith(REDIRECT_URL);
    expect(service.consumePageRedirectUrl()).toBeNull();
  });

  it('does not try to hard-redirect on the server', async () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };
    setup({
      platformId: 'server',
      responseInit,
      selectorOverrides: [
        {
          selector: CurrentResourceSelectors.getCurrentResource,
          value: createResource({ redirectUrl: REDIRECT_URL, redirectAutomatically: true }),
        },
      ],
    });

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(false);
    expect(windowMock.location.replace).not.toHaveBeenCalled();
    expect(service.consumePageRedirectUrl()).toBeNull();
  });

  it('reuses pending resource redirect without reloading', async () => {
    setup();

    await firstValueFrom(service.interceptResource(RESOURCE_ID));
    (store.dispatch as Mock).mockClear();

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(true);
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(service.consumePageRedirectUrl()).toBe(REDIRECT_URL);
  });

  it('loads resource landing again when there is no matching pending redirect', async () => {
    setup();

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(true);
    expect(store.dispatch).toHaveBeenCalledWith(new GetResource(RESOURCE_ID));
  });

  it('fails open when resource landing load errors', async () => {
    setup();
    (store.dispatch as Mock).mockReturnValueOnce(throwError(() => new Error('request failed')));

    const result = await firstValueFrom(service.prepareResourceLanding(RESOURCE_ID));

    expect(result).toBe(true);
  });

  it('stores softRedirectUrl for provider landing when auto-redirect is off', async () => {
    setup();

    const result = await firstValueFrom(
      service.prepareProviderLanding(RedirectProviderType.Registrations, PROVIDER_ID)
    );

    expect(result).toBe(true);
    expect(redirectApiService.getProviderRedirectInfo).toHaveBeenCalledWith(
      RedirectProviderType.Registrations,
      PROVIDER_ID
    );
    expect(service.consumePageRedirectUrl()).toBe(REDIRECT_URL);
  });

  it('reuses pending provider redirect without refetching', async () => {
    setup();

    await firstValueFrom(service.interceptProvider(RedirectProviderType.Preprints, PROVIDER_ID));
    redirectApiService.getProviderRedirectInfo.mockClear();

    const result = await firstValueFrom(service.prepareProviderLanding(RedirectProviderType.Preprints, PROVIDER_ID));

    expect(result).toBe(true);
    expect(redirectApiService.getProviderRedirectInfo).not.toHaveBeenCalled();
    expect(service.consumePageRedirectUrl()).toBe(REDIRECT_URL);
  });

  it('hard-redirects on provider landing when auto-redirect is on', async () => {
    setup();
    redirectApiService.getProviderRedirectInfo.mockReturnValueOnce(
      of({ id: PROVIDER_ID, redirectUrl: REDIRECT_URL, redirectAutomatically: true })
    );

    const result = await firstValueFrom(service.prepareProviderLanding(RedirectProviderType.Collections, PROVIDER_ID));

    expect(result).toBe(false);
    expect(windowMock.location.replace).toHaveBeenCalledWith(REDIRECT_URL);
  });

  it('sets the SSR response status and Location header for resource redirects', async () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };
    setup({
      platformId: 'server',
      responseInit,
      selectorOverrides: [
        {
          selector: CurrentResourceSelectors.getCurrentResource,
          value: createResource({ redirectUrl: REDIRECT_URL }),
        },
      ],
    });

    const result = await firstValueFrom(service.interceptResource(RESOURCE_ID));

    expect(result).toBe(true);
    expect(responseInit.status).toBe(301);
    expect(responseInit.headers).toBeInstanceOf(Headers);
    expect(new Headers(responseInit.headers).get('Location')).toBe(REDIRECT_URL);
    expect(windowMock.location.replace).not.toHaveBeenCalled();
    expect(router.createUrlTree).not.toHaveBeenCalled();
    expect(service.consumePageRedirectUrl()).toBeNull();
  });

  it('sets the SSR response status and Location header for provider redirects', async () => {
    const responseInit: ResponseInit = { status: 200, headers: new Headers() };
    setup({ platformId: 'server', responseInit });

    const result = await firstValueFrom(service.interceptProvider(RedirectProviderType.Preprints, PROVIDER_ID));

    expect(result).toBe(true);
    expect(responseInit.status).toBe(301);
    expect(responseInit.headers).toBeInstanceOf(Headers);
    expect(new Headers(responseInit.headers).get('Location')).toBe(REDIRECT_URL);
    expect(router.createUrlTree).not.toHaveBeenCalled();
    expect(service.consumePageRedirectUrl()).toBeNull();
  });
});
