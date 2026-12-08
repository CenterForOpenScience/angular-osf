import { Store } from '@ngxs/store';

import { firstValueFrom, isObservable, of, throwError } from 'rxjs';

import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlSegment, UrlTree } from '@angular/router';

import { WINDOW } from '@core/provider/window.provider';
import { PreprintProvidersService } from '@osf/features/preprints/services/preprint-providers.service';
import { GetPreprintProviderById } from '@osf/features/preprints/store/preprint-providers';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CollectionsService } from '@osf/shared/services/collections.service';
import { FilesService } from '@osf/shared/services/files.service';
import { RegistrationProviderService } from '@osf/shared/services/registration-provider.service';
import { GetCollectionProvider } from '@osf/shared/stores/collections';
import { CurrentResourceSelectors, GetResource, SetRedirectResource } from '@osf/shared/stores/current-resource';
import { GetRegistryProvider } from '@osf/shared/stores/registration-provider';

import {
  fileRedirectGuard,
  providerRedirectGuard,
  redirectFileGuidGuard,
  redirectGuard,
  redirectPageProviderGuard,
  redirectPageResourceGuard,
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
  let createUrlTree: ReturnType<typeof vi.fn>;
  let getFileGuid: ReturnType<typeof vi.fn>;
  let getPreprintProviderById: ReturnType<typeof vi.fn>;
  let getProviderBrand: ReturnType<typeof vi.fn>;
  let getCollectionProvider: ReturnType<typeof vi.fn>;
  let windowMock: { location: { href: string } };
  const redirectTree = { redirect: true } as unknown as UrlTree;

  function setup(overrides: { resource?: CurrentResource | null; provider?: Record<string, unknown> | null } = {}) {
    resource = overrides.resource ?? createResource({ id: RESOURCE_ID, redirectUrl: REDIRECT_URL });
    provider = overrides.provider ?? {
      id: PROVIDER_ID,
      name: 'Example provider',
      redirectUrl: REDIRECT_URL,
      redirectAutomatically: false,
    };

    storeDispatch = vi.fn(() => of(true));
    storeSelect = vi.fn((selector: unknown) =>
      of(selector === CurrentResourceSelectors.getCurrentResource ? resource : provider)
    );
    createUrlTree = vi.fn(() => redirectTree);
    getFileGuid = vi.fn(() => of({ id: FILE_ID, guid: FILE_GUID }));
    getPreprintProviderById = vi.fn(() => of(provider));
    getProviderBrand = vi.fn(() => of(provider));
    getCollectionProvider = vi.fn(() => of(provider));
    windowMock = { location: { href: '' } };

    const storeMock = {
      dispatch: storeDispatch,
      select: storeSelect,
    } as unknown as Store;
    const routerMock = {
      createUrlTree,
      getCurrentNavigation: vi.fn(() => ({ initialUrl: { queryParams: { view_only: 'token' } } })),
    } as unknown as Router;

    TestBed.configureTestingModule({
      providers: [
        { provide: Store, useValue: storeMock },
        { provide: Router, useValue: routerMock },
        { provide: WINDOW, useValue: windowMock as unknown as Window },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: FilesService, useValue: { getFileGuid } as unknown as FilesService },
        {
          provide: PreprintProvidersService,
          useValue: { getPreprintProviderById } as unknown as PreprintProvidersService,
        },
        {
          provide: RegistrationProviderService,
          useValue: { getProviderBrand } as unknown as RegistrationProviderService,
        },
        { provide: CollectionsService, useValue: { getCollectionProvider } as unknown as CollectionsService },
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

    it('redirects automatically for a GUID resource marked redirectAutomatically', async () => {
      setup({
        resource: createResource({
          id: RESOURCE_ID,
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        }),
      });

      const result = await runGuard(() => redirectGuard({} as never, createSegments(RESOURCE_ID)));

      expect(result).toBe(false);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(router.createUrlTree).not.toHaveBeenCalled();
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
        redirectFileGuidGuard(createActivatedRoute({ fileGuid: FILE_GUID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(FILE_GUID));
    });
  });

  describe('legacy file routes', () => {
    it('resolves a legacy file ID then redirects when its GUID has redirectUrl', async () => {
      setup({ resource: createResource({ id: FILE_GUID, type: 'files', redirectUrl: REDIRECT_URL }) });

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(redirectTree);
      expect(getFileGuid).toHaveBeenCalledWith(FILE_ID);
      expect(store.dispatch).toHaveBeenCalledWith(new GetResource(FILE_GUID));
    });

    it('allows the legacy file route when no GUID is returned', async () => {
      setup();
      getFileGuid.mockReturnValueOnce(of({ id: FILE_ID, guid: null }));

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('allows the legacy file route when file lookup fails', async () => {
      setup();
      getFileGuid.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        fileRedirectGuard(createActivatedRoute({ fileId: FILE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
    });
  });

  describe('provider discovery guard', () => {
    it.each([
      ['preprint', GetPreprintProviderById],
      ['registry', GetRegistryProvider],
      ['collection', GetCollectionProvider],
    ] as const)('redirects a %s provider with redirectUrl', async (type, providerAction) => {
      setup({ provider: { id: PROVIDER_ID, name: 'Example provider', redirectUrl: REDIRECT_URL } });
      const route = createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: type });

      const result = await runGuard(() => providerRedirectGuard(route, {} as RouterStateSnapshot));

      expect(result).toBe(redirectTree);
      expect(store.dispatch).toHaveBeenNthCalledWith(1, new providerAction(PROVIDER_ID));
      expect(store.dispatch).toHaveBeenNthCalledWith(
        2,
        new SetRedirectResource({
          id: PROVIDER_ID,
          type: `${type}-provider`,
          title: 'Example provider',
          permissions: [],
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: false,
        })
      );
      expect(router.createUrlTree).toHaveBeenCalledWith(['/redirect/provider', type, PROVIDER_ID], {
        queryParams: { view_only: 'token' },
      });
    });

    it('allows a provider discovery route when its provider has no redirectUrl', async () => {
      setup({ provider: { id: PROVIDER_ID, name: 'Example provider' } });

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: 'preprint' }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(store.dispatch).toHaveBeenCalledTimes(1);
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('redirects automatically for a provider marked redirectAutomatically', async () => {
      setup({
        provider: {
          id: PROVIDER_ID,
          name: 'Example provider',
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        },
      });

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: 'preprint' }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(false);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(router.createUrlTree).not.toHaveBeenCalled();
      expect(store.dispatch).toHaveBeenCalledTimes(1);
    });

    it('allows provider discovery when type or provider ID is missing', async () => {
      setup();

      const result = await runGuard(() =>
        providerRedirectGuard(createActivatedRoute({}, { redirectProviderType: 'preprint' }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('fails open when provider loading fails', async () => {
      setup();
      storeDispatch.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        providerRedirectGuard(
          createActivatedRoute({ providerId: PROVIDER_ID }, { redirectProviderType: 'collection' }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
    });
  });

  describe('provider landing route', () => {
    it.each([
      ['preprint', 'getPreprintProviderById'],
      ['registry', 'getProviderBrand'],
      ['collection', 'getCollectionProvider'],
    ] as const)('reloads %s provider metadata on direct visit', async (type, serviceMethod) => {
      setup();
      const route = createActivatedRoute({ providerType: type, id: PROVIDER_ID });

      const result = await runGuard(() => redirectPageProviderGuard(route, {} as RouterStateSnapshot));

      expect(result).toBe(true);
      if (serviceMethod === 'getPreprintProviderById') {
        expect(getPreprintProviderById).toHaveBeenCalledWith(PROVIDER_ID);
      } else if (serviceMethod === 'getProviderBrand') {
        expect(getProviderBrand).toHaveBeenCalledWith(PROVIDER_ID);
      } else {
        expect(getCollectionProvider).toHaveBeenCalledWith(PROVIDER_ID);
      }
      expect(store.dispatch).toHaveBeenCalledWith(
        new SetRedirectResource({
          id: PROVIDER_ID,
          type: `${type}-provider`,
          title: 'Example provider',
          permissions: [],
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: false,
        })
      );
    });

    it('does not load provider data for an unsupported provider type', async () => {
      setup();

      const result = await runGuard(() =>
        redirectPageProviderGuard(
          createActivatedRoute({ providerType: 'unknown', id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
      expect(getPreprintProviderById).not.toHaveBeenCalled();
      expect(getProviderBrand).not.toHaveBeenCalled();
      expect(getCollectionProvider).not.toHaveBeenCalled();
    });

    it('redirects automatically on a direct provider-landing visit', async () => {
      setup({
        provider: {
          id: PROVIDER_ID,
          name: 'Example provider',
          redirectUrl: REDIRECT_URL,
          redirectAutomatically: true,
        },
      });

      const result = await runGuard(() =>
        redirectPageProviderGuard(
          createActivatedRoute({ providerType: 'registry', id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(false);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(store.dispatch).not.toHaveBeenCalled();
    });

    it('fails open if direct provider loading fails', async () => {
      setup();
      getProviderBrand.mockReturnValueOnce(throwError(() => new Error('request failed')));

      const result = await runGuard(() =>
        redirectPageProviderGuard(
          createActivatedRoute({ providerType: 'registry', id: PROVIDER_ID }),
          {} as RouterStateSnapshot
        )
      );

      expect(result).toBe(true);
    });
  });

  describe('redirect landing resource guard', () => {
    it('loads resource state for direct visits and refreshes', async () => {
      setup();

      const result = await runGuard(() =>
        redirectPageResourceGuard(createActivatedRoute({ id: RESOURCE_ID }), {} as RouterStateSnapshot)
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
        redirectPageResourceGuard(createActivatedRoute({ id: RESOURCE_ID }), {} as RouterStateSnapshot)
      );

      expect(result).toBe(false);
      expect(windowMock.location.href).toBe(REDIRECT_URL);
      expect(router.createUrlTree).not.toHaveBeenCalled();
    });

    it('allows a landing route without a resource ID', async () => {
      setup();

      const result = await runGuard(() =>
        redirectPageResourceGuard(createActivatedRoute({}), {} as RouterStateSnapshot)
      );

      expect(result).toBe(true);
      expect(store.dispatch).not.toHaveBeenCalled();
    });
  });
});
