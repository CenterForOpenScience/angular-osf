import { Store } from '@ngxs/store';

import { MockProvider } from 'ng-mocks';

import { firstValueFrom, isObservable, of, throwError } from 'rxjs';

import { Mock } from 'vitest';

import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlSegment, UrlTree } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { RedirectInfo } from '@core/models/redirect-info.model';
import { WINDOW } from '@core/provider/window.provider';
import { RedirectApiService } from '@core/services/redirect-api.service';
import { RedirectLinkService } from '@core/services/redirect-link.service';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CurrentResourceSelectors, GetResource } from '@osf/shared/stores/current-resource';

import { RedirectApiServiceMock, RedirectApiServiceMockType } from '@testing/providers/redirect-api.service.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import { provideMockStore } from '@testing/providers/store-provider.mock';
import { WindowMock, WindowMockType } from '@testing/providers/window.provider.mock';

import {
  fileRedirectGuard,
  providerRedirectGuard,
  redirectGuard,
  redirectPageGuard,
  redirectResourceGuard,
} from './redirect-link.guard';

const REDIRECT_URL = 'https://example.org/redirect';
const RESOURCE_ID = 'resource-123';
const PROVIDER_ID = 'provider-123';
const FILE_ID = 'file-id-123';
const FILE_GUID = 'file-guid-123';

function createResource(overrides: Partial<CurrentResource> = {}): CurrentResource {
  return {
    id: RESOURCE_ID,
    type: 'nodes',
    permissions: [],
    redirectAutomatically: false,
    ...overrides,
  };
}

function createActivatedRoute(params: Record<string, string>, data: Record<string, unknown> = {}) {
  return {
    data,
    paramMap: { get: (name: string) => params[name] ?? null },
  } as unknown as ActivatedRouteSnapshot;
}

describe('redirect-link guards', () => {
  let store: Store;
  let router: RouterMockType;
  let redirectApiService: RedirectApiServiceMockType;
  let getFileRedirectInfo: Mock;
  let getProviderRedirectInfo: Mock;
  let windowMock: WindowMockType;
  const redirectTree = { redirect: true } as unknown as UrlTree;

  function setup(
    overrides: {
      resource?: CurrentResource | null;
      provider?: Partial<RedirectInfo> | null;
    } = {}
  ) {
    const resource = overrides.resource ?? createResource({ id: RESOURCE_ID, redirectUrl: REDIRECT_URL });
    const provider: RedirectInfo = overrides.provider
      ? {
          id: PROVIDER_ID,
          redirectAutomatically: false,
          ...overrides.provider,
        }
      : {
          id: PROVIDER_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: false,
        };

    redirectApiService = RedirectApiServiceMock.create()
      .withFileRedirectInfo({
        id: FILE_GUID,
        redirectUrl: REDIRECT_URL,
        redirectAutomatically: false,
      })
      .withProviderRedirectInfo(provider)
      .build();
    getFileRedirectInfo = redirectApiService.getFileRedirectInfo;
    getProviderRedirectInfo = redirectApiService.getProviderRedirectInfo;
    windowMock = WindowMock.simple();
    router = RouterMockBuilder.create()
      .withCreateUrlTree(vi.fn(() => redirectTree))
      .withCurrentNavigationQueryParams({ view_only: 'token' })
      .build();

    TestBed.configureTestingModule({
      providers: [
        RedirectLinkService,
        provideMockStore({
          selectors: [{ selector: CurrentResourceSelectors.getCurrentResource, value: resource }],
        }),
        MockProvider(Router, router),
        MockProvider(WINDOW, windowMock as unknown as Window),
        MockProvider(PLATFORM_ID, 'browser'),
        MockProvider(RedirectApiService, redirectApiService),
      ],
    });

    store = TestBed.inject(Store);
  }

  function runGuard(guard: () => unknown): Promise<unknown> {
    const result = TestBed.runInInjectionContext(guard);
    return isObservable(result) ? firstValueFrom(result) : Promise.resolve(result);
  }

  function createSegments(...paths: string[]): UrlSegment[] {
    return paths.map((path) => new UrlSegment(path, {}));
  }

  describe('GUID resource guards', () => {
    it('redirects a GUID route when its resource has redirectUrl', async () => {
      setup({ resource: createResource({ id: RESOURCE_ID, redirectUrl: REDIRECT_URL }) });

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(RESOURCE_ID));
      expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', RESOURCE_ID], {
        queryParams: { view_only: 'token' },
      });
    });

    it('allows a GUID route when its resource has no redirectUrl', async () => {
      setup({ resource: createResource({ id: RESOURCE_ID, redirectUrl: undefined }) });

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(true);
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('creates a redirect landing route for a GUID resource marked redirectAutomatically', async () => {
      setup({
        resource: createResource({
          id: RESOURCE_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        }),
      });

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(redirectTree);
      expect(windowMock.location.replace).not.toHaveBeenCalled();
    });

    it('allows a GUID route when the resource ID does not match', async () => {
      setup({ resource: createResource({ id: 'another-id', redirectUrl: REDIRECT_URL }) });

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(true);
    });

    it('allows a GUID route with no ID and does not request a resource', async () => {
      setup();

      const result = await runGuard(() => redirectGuard({} as never, []));

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('does not check the parent resource for a file-detail URL', async () => {
      setup();

      const result = await runGuard(() => redirectGuard({} as never, createSegments('node-id', 'files', FILE_GUID)));

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('still checks the resource for a file-provider listing URL', async () => {
      setup({ resource: createResource({ id: 'node-id', redirectUrl: REDIRECT_URL }) });

      const result = await runGuard(() => redirectGuard({} as never, createSegments('node-id', 'files', 'osfstorage')));

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource('node-id'));
    });

    it('fails open when loading a GUID resource fails', async () => {
      setup();
      (store.dispatch as Mock).mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(true);
    });

    it('uses the configured parameter for a resource route', async () => {
      setup({ resource: createResource({ id: RESOURCE_ID, redirectUrl: REDIRECT_URL }) });
      const route = createActivatedRoute({ preprintId: RESOURCE_ID }, { redirectResourceParam: 'preprintId' });

      const result = await runGuard(() => redirectResourceGuard(route, {} as RouterStateSnapshot));

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(RESOURCE_ID));
      expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', RESOURCE_ID], {
        queryParams: { view_only: 'token' },
      });
    });

    it('allows a resource route when its configured ID is missing', async () => {
      setup();

      const result = await runGuard(() =>
        redirectResourceGuard(
          createActivatedRoute({}, { redirectResourceParam: 'preprintId' }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('checks a file GUID route parameter', async () => {
      setup({ resource: createResource({ id: FILE_GUID, type: 'files', redirectUrl: REDIRECT_URL }) });

      const result = await runGuard(() =>
        redirectResourceGuard(
          createActivatedRoute({ fileGuid: FILE_GUID }, { redirectResourceParam: 'fileGuid' }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(FILE_GUID));
      expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', FILE_GUID], {
        queryParams: { view_only: 'token' },
      });
    });
  });

  describe('file routes', () => {
    it('resolves a file ID then creates a redirect landing route', async () => {
      setup();

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(redirectTree);
      expect(getFileRedirectInfo).toHaveBeenCalledWith(FILE_ID);
      expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect', FILE_GUID], {
        queryParams: { view_only: 'token' },
      });
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('allows the file route when no GUID is returned', async () => {
      setup();
      getFileRedirectInfo.mockReturnValueOnce(of(null));

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('allows the file route when file lookup fails', async () => {
      setup();
      getFileRedirectInfo.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
    });
  });

  describe('provider discovery guard', () => {
    it.each([RedirectProviderType.Preprints, RedirectProviderType.Registrations, RedirectProviderType.Collections])(
      'redirects a %s provider with redirectUrl',
      async (type) => {
        setup({ provider: { id: PROVIDER_ID, redirectUrl: REDIRECT_URL } });
        const route = createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: type });

        const result = await runGuard(() => providerRedirectGuard(route, {} as RouterStateSnapshot));

        expect(result).toBe(redirectTree);
        expect(getProviderRedirectInfo).toHaveBeenCalledWith(type, PROVIDER_ID);
        expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect/provider', type, PROVIDER_ID], {
          queryParams: { view_only: 'token' },
        });
      }
    );

    it('allows a provider discovery route when its provider has no redirectUrl', async () => {
      setup({ provider: { id: PROVIDER_ID } });

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: RedirectProviderType.Preprints }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('redirects automatically for a provider marked redirectAutomatically', async () => {
      setup({
        provider: {
          id: PROVIDER_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        },
      });

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: RedirectProviderType.Preprints }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(redirectTree);
      expect(windowMock.location.replace).not.toHaveBeenCalled();
      expect(router.createUrlTree).toHaveBeenCalledWith(
        ['/redirect/provider', RedirectProviderType.Preprints, PROVIDER_ID],
        {
          queryParams: { view_only: 'token' },
        }
      );
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('allows provider discovery when type or provider ID is missing', async () => {
      setup();

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({}, { redirectProviderType: RedirectProviderType.Preprints }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(getProviderRedirectInfo).not.toHaveBeenCalled();
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('fails open when provider loading fails', async () => {
      setup();
      getProviderRedirectInfo.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: RedirectProviderType.Collections }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
    });
  });

  describe('redirect landing route', () => {
    it.each([RedirectProviderType.Preprints, RedirectProviderType.Registrations, RedirectProviderType.Collections])(
      'reloads %s provider metadata on direct visit',
      async (type) => {
        setup();
        const route = createActivatedRoute({ providerType: type, id: PROVIDER_ID });

        const result = await runGuard(() => redirectPageGuard(route, {} as RouterStateSnapshot));

        expect(result).toBe(true);
        expect(getProviderRedirectInfo).toHaveBeenCalledWith(type, PROVIDER_ID);
        expect(store.dispatch).not.toHaveBeenCalled();
      }
    );

    it('skips provider reload when redirect metadata is pending from discovery', async () => {
      setup({ provider: { id: PROVIDER_ID, redirectUrl: REDIRECT_URL, redirectAutomatically: false } });

      await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: RedirectProviderType.Preprints }),
          {} as RouterStateSnapshot
        )
      );

      const result = await runGuard(() =>
        redirectPageGuard(
          createActivatedRoute({ providerType: RedirectProviderType.Preprints, id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(getProviderRedirectInfo).toHaveBeenCalledTimes(1);
    });

    it('does not load provider data for an unsupported provider type', async () => {
      setup();

      const result = await runGuard(() =>
        redirectPageGuard(createActivatedRoute({ providerType: 'unknown', id: PROVIDER_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(getProviderRedirectInfo).not.toHaveBeenCalled();
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('redirects automatically on a direct provider-landing visit', async () => {
      setup({
        provider: {
          id: PROVIDER_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        },
      });

      const result = await runGuard(() =>
        redirectPageGuard(
          createActivatedRoute({ providerType: RedirectProviderType.Registrations, id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(false);
      expect(windowMock.location.replace).toHaveBeenCalledWith(REDIRECT_URL);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('fails open if provider landing loading fails', async () => {
      setup();
      getProviderRedirectInfo.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        redirectPageGuard(
          createActivatedRoute({ providerType: RedirectProviderType.Registrations, id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
    });

    it('loads resource state for direct visits and refreshes', async () => {
      setup();

      const result = await runGuard(() =>
        redirectPageGuard(createActivatedRoute({ id: RESOURCE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(RESOURCE_ID));
    });

    it('redirects automatically on a direct resource-landing visit', async () => {
      setup({
        resource: createResource({
          id: RESOURCE_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        }),
      });

      const result = await runGuard(() =>
        redirectPageGuard(createActivatedRoute({ id: RESOURCE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(false);
      expect(windowMock.location.replace).toHaveBeenCalledWith(REDIRECT_URL);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('allows a landing route without a resource ID', async () => {
      setup();

      const result = await runGuard(() => redirectPageGuard(createActivatedRoute({}), {} as RouterStateSnapshot));

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });
  });
});
