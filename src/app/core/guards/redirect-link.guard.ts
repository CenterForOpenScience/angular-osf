import { Store } from '@ngxs/store';

import { catchError, map, of, switchMap, take } from 'rxjs';

import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';

import { WINDOW } from '@core/provider/window.provider';
import { FileProvider } from '@osf/features/files/constants';
import { PreprintProvidersService } from '@osf/features/preprints/services/preprint-providers.service';
import { GetPreprintProviderById, PreprintProvidersSelectors } from '@osf/features/preprints/store/preprint-providers';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CollectionsService } from '@osf/shared/services/collections.service';
import { FilesService } from '@osf/shared/services/files.service';
import { RegistrationProviderService } from '@osf/shared/services/registration-provider.service';
import { CollectionsSelectors, GetCollectionProvider } from '@osf/shared/stores/collections';
import { CurrentResourceSelectors, GetResource, SetRedirectResource } from '@osf/shared/stores/current-resource';
import { GetRegistryProvider, RegistrationProviderSelectors } from '@osf/shared/stores/registration-provider';

type RedirectProviderType = 'preprint' | 'registry' | 'collection';

function toProviderRedirectResource(
  id: string,
  type: RedirectProviderType,
  name: string,
  redirectUrl?: string,
  redirectAutomatically = false
): CurrentResource {
  return {
    id,
    type: `${type}-provider`,
    title: name,
    permissions: [],
    redirectUrl,
    redirectAutomatically,
  };
}

function getProviderRedirectTree(type: RedirectProviderType, id: string, router: Router) {
  const queryParams = router.getCurrentNavigation()?.initialUrl.queryParams;
  return router.createUrlTree(['/redirect/provider', type, id], { queryParams });
}

function loadProviderFromStore(type: RedirectProviderType, id: string, store: Store) {
  switch (type) {
    case 'preprint':
      return store.dispatch(new GetPreprintProviderById(id)).pipe(
        switchMap(() => store.select(PreprintProvidersSelectors.getPreprintProviderDetails(id)).pipe(take(1))),
        map((provider) =>
          provider?.id === id
            ? toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
            : null
        )
      );
    case 'registry':
      return store.dispatch(new GetRegistryProvider(id)).pipe(
        switchMap(() => store.select(RegistrationProviderSelectors.getBrandedProvider).pipe(take(1))),
        map((provider) =>
          provider?.id === id
            ? toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
            : null
        )
      );
    case 'collection':
      return store.dispatch(new GetCollectionProvider(id)).pipe(
        switchMap(() => store.select(CollectionsSelectors.getCollectionProvider).pipe(take(1))),
        map((provider) =>
          provider?.id === id
            ? toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
            : null
        )
      );
  }
}

function loadProviderDirectly(type: RedirectProviderType, id: string) {
  switch (type) {
    case 'preprint':
      return inject(PreprintProvidersService)
        .getPreprintProviderById(id)
        .pipe(
          map((provider) =>
            toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
          )
        );
    case 'registry':
      return inject(RegistrationProviderService)
        .getProviderBrand(id)
        .pipe(
          map((provider) =>
            toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
          )
        );
    case 'collection':
      return inject(CollectionsService)
        .getCollectionProvider(id)
        .pipe(
          map((provider) =>
            toProviderRedirectResource(id, type, provider.name, provider.redirectUrl, provider.redirectAutomatically)
          )
        );
  }
}

export const providerRedirectGuard: CanActivateFn = (route) => {
  const type = route.data['redirectProviderType'] as RedirectProviderType | undefined;
  const id = route.paramMap.get('providerId');
  if (!type || !id) {
    return true;
  }
  const store = inject(Store);
  const router = inject(Router);
  const windowRef = inject(WINDOW);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  return loadProviderFromStore(type, id, store).pipe(
    switchMap((resource) => {
      if (!resource?.redirectUrl) {
        return of(true);
      }

      if (resource.redirectAutomatically && isBrowser) {
        windowRef.location.replace(resource.redirectUrl);
        return of(false);
      }

      return store
        .dispatch(new SetRedirectResource(resource))
        .pipe(map(() => getProviderRedirectTree(type, id, router)));
    }),
    catchError(() => of(true))
  );
};

export const redirectPageProviderGuard: CanActivateFn = (route) => {
  const type = route.paramMap.get('providerType') as RedirectProviderType | null;
  const id = route.paramMap.get('id');
  if (!type || !id || !['preprint', 'registry', 'collection'].includes(type)) {
    return true;
  }
  const store = inject(Store);
  const windowRef = inject(WINDOW);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  return loadProviderDirectly(type, id).pipe(
    switchMap((resource) => {
      if (resource.redirectUrl && resource.redirectAutomatically && isBrowser) {
        windowRef.location.replace(resource.redirectUrl);
        return of(false);
      }

      return store.dispatch(new SetRedirectResource(resource)).pipe(map(() => true));
    }),
    catchError(() => of(true))
  );
};

function getRedirectUrlTree(resourceId: string, router: Router) {
  const queryParams = router.currentNavigation()?.initialUrl.queryParams;
  return router.createUrlTree(['/redirect', resourceId], { queryParams });
}

function getResourceRedirectResult(
  resource: CurrentResource | null,
  router: Router,
  windowRef: Window,
  isBrowser: boolean
) {
  if (!resource?.redirectUrl) {
    return true;
  }

  if (resource.redirectAutomatically && isBrowser) {
    windowRef.location.replace(resource.redirectUrl);
    return false;
  }

  return getRedirectUrlTree(resource.id, router);
}

function redirectIfResourceHasRedirectUrl(
  resourceId: string,
  store: Store,
  router: Router,
  windowRef: Window,
  isBrowser: boolean
) {
  return store.dispatch(new GetResource(resourceId)).pipe(
    switchMap(() => store.select(CurrentResourceSelectors.getCurrentResource).pipe(take(1))),
    map((resource) =>
      resource?.id === resourceId ? getResourceRedirectResult(resource, router, windowRef, isBrowser) : true
    ),
    catchError(() => of(true))
  );
}

export const redirectGuard: CanMatchFn = (_route, segments) => {
  const resourceId = segments[0]?.path;
  if (!resourceId) {
    return true;
  }
  const isFileDetailRoute =
    segments[1]?.path === 'files' &&
    !!segments[2]?.path &&
    segments[2].path !== 'metadata' &&
    !Object.values(FileProvider).includes(segments[2].path as (typeof FileProvider)[keyof typeof FileProvider]);

  if (isFileDetailRoute) {
    return true;
  }

  return redirectIfResourceHasRedirectUrl(
    resourceId,
    inject(Store),
    inject(Router),
    inject(WINDOW),
    isPlatformBrowser(inject(PLATFORM_ID))
  );
};

export const redirectResourceGuard: CanActivateFn = (route) => {
  const paramName = (route.data['redirectResourceParam'] as string | undefined) ?? 'id';
  const resourceId = route.paramMap.get(paramName);
  if (!resourceId) {
    return true;
  }
  return redirectIfResourceHasRedirectUrl(
    resourceId,
    inject(Store),
    inject(Router),
    inject(WINDOW),
    isPlatformBrowser(inject(PLATFORM_ID))
  );
};

export const redirectFileGuidGuard: CanActivateFn = (route) => {
  const fileGuid = route.paramMap.get('fileGuid');
  if (!fileGuid) {
    return true;
  }
  return redirectIfResourceHasRedirectUrl(
    fileGuid,
    inject(Store),
    inject(Router),
    inject(WINDOW),
    isPlatformBrowser(inject(PLATFORM_ID))
  );
};

export const fileRedirectGuard: CanActivateFn = (route) => {
  const fileId = route.paramMap.get('fileId');
  if (!fileId) {
    return true;
  }
  const filesService = inject(FilesService);
  const store = inject(Store);
  const router = inject(Router);
  const windowRef = inject(WINDOW);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  return filesService.getFileGuid(fileId).pipe(
    switchMap((file) =>
      file.guid ? redirectIfResourceHasRedirectUrl(file.guid, store, router, windowRef, isBrowser) : of(true)
    ),
    catchError(() => of(true))
  );
};

export const redirectPageResourceGuard: CanActivateFn = (route) => {
  const resourceId = route.paramMap.get('id');
  if (!resourceId) {
    return true;
  }
  const store = inject(Store);
  const windowRef = inject(WINDOW);
  const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  return store.dispatch(new GetResource(resourceId)).pipe(
    switchMap(() => store.select(CurrentResourceSelectors.getCurrentResource).pipe(take(1))),
    map((resource) => {
      if (resource?.id === resourceId && resource.redirectUrl && resource.redirectAutomatically && isBrowser) {
        windowRef.location.replace(resource.redirectUrl);
        return false;
      }

      return true;
    }),
    catchError(() => of(true))
  );
};
