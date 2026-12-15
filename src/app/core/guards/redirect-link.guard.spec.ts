import { Store } from '@ngxs/store';

import { firstValueFrom, isObservable, of, throwError } from 'rxjs';

import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlSegment, UrlTree } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { WINDOW } from '@core/provider/window.provider';
import { RedirectApiService } from '@core/services/redirect-api.service';
import { RedirectLinkService } from '@core/services/redirect-link.service';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CurrentResourceSelectors, GetResource } from '@osf/shared/stores/current-resource';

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
  let router: Router;
  let resource: CurrentResource | null;
  let provider: Record<string, unknown> | null;
  let storeDispatch: ReturnType<typeof vi.fn>;
  let storeSelect: ReturnType<typeof vi.fn>;
  let storeSelectSnapshot: ReturnType<typeof vi.fn>;
  let createUrlTree: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;
  let getFileRedirectInfo: ReturnType<typeof vi.fn>;
  let getProviderRedirectInfo: ReturnType<typeof vi.fn>;
  let windowMock: {
    location: { href: string; replace: ReturnType<typeof vi.fn> };
    history: { state: Record<string, unknown> };
  };
  const redirectTree = { redirect: true } as unknown as UrlTree;

  function setup(
    overrides: {
      resource?: CurrentResource | null;
      provider?: Record<string, unknown> | null;
      navigationRedirectUrl?: string;
    } = {}
  ) {
    resource = overrides.resource ?? createResource({ id: RESOURCE_ID, redirectUrl: REDIRECT_URL });
    provider = overrides.provider ?? {
      id: PROVIDER_ID,
      redirectUrl: REDIRECT_URL,
      redirectAutomatically: false,
    };

    storeDispatch = vi.fn(() => of(true));
    storeSelect = vi.fn((selector: unknown) =>
      of(selector === CurrentResourceSelectors.getCurrentResource ? resource : provider)
    );
    storeSelectSnapshot = vi.fn((selector: unknown) =>
      selector === CurrentResourceSelectors.getCurrentResource ? resource : provider
    );
    createUrlTree = vi.fn(() => redirectTree);
    navigate = vi.fn();
    getFileRedirectInfo = vi.fn(() =>
      of({
        id: FILE_GUID,
        redirectUrl: REDIRECT_URL,
        redirectAutomatically: false,
      })
    );
    getProviderRedirectInfo = vi.fn(() => of(provider));
    windowMock = {
      location: {
        href: '',
        replace: vi.fn((url: string) => {
          windowMock.location.href = url;
        }),
      },
      history: { state: {} },
    };

    const storeMock = {
      dispatch: storeDispatch,
      select: storeSelect,
      selectSnapshot: storeSelectSnapshot,
    } as unknown as Store;
    const routerMock = {
      createUrlTree,
      navigate,
      currentNavigation: vi.fn(() => ({
        initialUrl: { queryParams: { view_only: 'token' } },
        extras: {
          state: overrides.navigationRedirectUrl ? { redirectUrl: overrides.navigationRedirectUrl } : undefined,
        },
      })),
      lastSuccessfulNavigation: vi.fn(() => null),
    } as unknown as Router;

    TestBed.configureTestingModule({
      providers: [
        RedirectLinkService,
        { provide: Store, useValue: storeMock },
        { provide: Router, useValue: routerMock },
        { provide: WINDOW, useValue: windowMock as unknown as Window },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: RedirectApiService,
          useValue: {
            getFileRedirectInfo,
            getProviderRedirectInfo,
          } as unknown as RedirectApiService,
        },
      ],
    });

    store = TestBed.inject(Store);
    router = TestBed.inject(Router);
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
      storeDispatch.mockReturnValueOnce(throwError(() => new Error('request failed')));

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
      getFileRedirectInfo.mockReturnValueOnce(of({ id: null, redirectUrl: null, redirectAutomatically: false }));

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
