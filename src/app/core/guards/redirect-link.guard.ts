import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, UrlSegment } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { RedirectLinkService } from '@core/services/redirect-link.service';
import { FileProvider } from '@osf/shared/constants/file-provider.constants';

const FILE_PROVIDERS = new Set<string>(Object.values(FileProvider));
const REDIRECT_PROVIDER_TYPES = new Set<string>(Object.values(RedirectProviderType));

function isFileDetailRoute([, section, child]: UrlSegment[]): boolean {
  return section?.path === 'files' && !!child?.path && child.path !== 'metadata' && !FILE_PROVIDERS.has(child.path);
}

function isRedirectProviderType(type: string): type is RedirectProviderType {
  return REDIRECT_PROVIDER_TYPES.has(type);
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

  return inject(RedirectLinkService).interceptFileById(fileId);
};

export const redirectPageGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id');
  if (!id) {
    return true;
  }

  const providerType = route.paramMap.get('providerType');
  const redirectLinkService = inject(RedirectLinkService);

  if (!providerType) {
    return redirectLinkService.prepareResourceLanding(id);
  }

  if (!isRedirectProviderType(providerType)) {
    return true;
  }

  return redirectLinkService.prepareProviderLanding(providerType, id);
};
