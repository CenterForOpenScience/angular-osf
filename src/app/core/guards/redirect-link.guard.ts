import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, UrlSegment } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { RedirectLinkService } from '@core/services/redirect-link.service';
import { FileProvider } from '@osf/features/files/constants';

function isFileDetailRoute(segments: UrlSegment[]): boolean {
  return (
    segments[1]?.path === 'files' &&
    !!segments[2]?.path &&
    segments[2].path !== 'metadata' &&
    !Object.values(FileProvider).includes(segments[2].path as (typeof FileProvider)[keyof typeof FileProvider])
  );
}

export const redirectGuard: CanMatchFn = (_route, segments) => {
  const resourceId = segments[0]?.path;

  if (!resourceId || isFileDetailRoute(segments)) {
    return true;
  }

  return inject(RedirectLinkService).interceptResource(resourceId);
};

export const redirectResourceGuard: CanActivateFn = (route) => {
  const paramName = (route.data['redirectResourceParam'] as string | undefined) ?? 'id';
  const resourceId = route.paramMap.get(paramName);

  if (!resourceId) {
    return true;
  }

  return inject(RedirectLinkService).interceptResource(resourceId);
};

export const providerRedirectGuard: CanActivateFn = (route) => {
  const type = route.data['redirectProviderType'] as RedirectProviderType | undefined;
  const id = route.paramMap.get('providerId');

  if (!type || !id) {
    return true;
  }

  return inject(RedirectLinkService).interceptProvider(type, id);
};

export const fileRedirectGuard: CanActivateFn = (route) => {
  const fileId = route.paramMap.get('fileId');

  if (!fileId) {
    return true;
  }

  return inject(RedirectLinkService).interceptFileByLegacyId(fileId);
};

export const redirectPageGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id');

  if (!id) {
    return true;
  }

  const providerType = route.paramMap.get('providerType') as RedirectProviderType | null | undefined;
  const redirectLinkService = inject(RedirectLinkService);

  if (!providerType) {
    return redirectLinkService.prepareResourceLanding(id);
  }

  const isProviderType =
    !!providerType && Object.values(RedirectProviderType).includes(providerType as RedirectProviderType);

  if (!isProviderType) {
    return true;
  }

  return redirectLinkService.prepareProviderLanding(providerType, id);
};
