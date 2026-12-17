import { Store } from '@ngxs/store';

import { catchError, map, Observable, of, switchMap } from 'rxjs';

import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, RESPONSE_INIT } from '@angular/core';
import { GuardResult, Router } from '@angular/router';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { PendingRedirectInfo, RedirectInfo } from '@core/models/redirect-info.model';
import { WINDOW } from '@core/provider/window.provider';
import { RedirectApiService } from '@core/services/redirect-api.service';
import { CurrentResourceSelectors, GetResource } from '@osf/shared/stores/current-resource';

@Injectable({
  providedIn: 'root',
})
export class RedirectLinkService {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });
  private readonly windowRef = inject(WINDOW);
  private readonly redirectApiService = inject(RedirectApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private pendingRedirect: PendingRedirectInfo | null = null;
  private softRedirectUrl: string | null = null;

  interceptResource(id: string): Observable<GuardResult> {
    return this.redirectToLanding(this.loadResource(id), ['/redirect', id]);
  }

  interceptProvider(type: RedirectProviderType, id: string): Observable<GuardResult> {
    return this.redirectToLanding(this.redirectApiService.getProviderRedirectInfo(type, id), [
      '/redirect/provider',
      type,
      id,
    ]);
  }

  interceptFileById(fileId: string): Observable<GuardResult> {
    return this.redirectApiService.getFileRedirectInfo(fileId).pipe(
      switchMap((redirectInfo) =>
        redirectInfo?.id ? this.redirectToLanding(of(redirectInfo), ['/redirect', redirectInfo.id]) : of(true)
      ),
      catchError(() => of(true))
    );
  }

  prepareResourceLanding(id: string): Observable<boolean> {
    return this.prepareLanding(['/redirect', id], () => this.loadResource(id));
  }

  prepareProviderLanding(type: RedirectProviderType, id: string): Observable<boolean> {
    return this.prepareLanding(['/redirect/provider', type, id], () =>
      this.redirectApiService.getProviderRedirectInfo(type, id)
    );
  }

  consumePageRedirectUrl(): string | null {
    const redirectUrl = this.softRedirectUrl;
    this.softRedirectUrl = null;
    return redirectUrl;
  }

  private redirectToLanding(
    redirectInfo$: Observable<RedirectInfo | null>,
    landingPath: string[]
  ): Observable<GuardResult> {
    return redirectInfo$.pipe(
      map((redirectInfo) => {
        if (!redirectInfo?.redirectUrl) {
          return true;
        }

        if (this.applySsrRedirect(redirectInfo.redirectUrl)) {
          return true;
        }

        this.pendingRedirect = { ...redirectInfo, pathKey: landingPath.join('/') };
        return this.router.createUrlTree(landingPath, {
          queryParams: this.router.currentNavigation()?.initialUrl.queryParams,
        });
      }),
      catchError(() => of(true))
    );
  }

  private prepareLanding(
    landingPath: string[],
    loadRedirectInfo: () => Observable<RedirectInfo | null>
  ): Observable<boolean> {
    const pathKey = landingPath.join('/');
    const pendingRedirect = this.pendingRedirect?.pathKey === pathKey ? this.pendingRedirect : null;
    this.pendingRedirect = null;

    return (pendingRedirect ? of(pendingRedirect) : loadRedirectInfo()).pipe(
      map((redirectInfo) => {
        if (!redirectInfo?.redirectUrl) {
          return true;
        }

        if (this.applySsrRedirect(redirectInfo.redirectUrl)) {
          return false;
        }

        if (redirectInfo.redirectAutomatically && this.isBrowser) {
          this.windowRef.location.replace(redirectInfo.redirectUrl);
          return false;
        }

        this.softRedirectUrl = redirectInfo.redirectUrl;
        return true;
      }),
      catchError(() => of(true))
    );
  }

  private loadResource(id: string): Observable<RedirectInfo | null> {
    return this.store.dispatch(new GetResource(id)).pipe(
      map(() => this.store.selectSnapshot(CurrentResourceSelectors.getCurrentResource)),
      map((resource) =>
        resource?.id === id
          ? {
              id: resource.id,
              redirectUrl: resource.redirectUrl,
              redirectAutomatically: resource.redirectAutomatically,
            }
          : null
      )
    );
  }

  private applySsrRedirect(redirectUrl: string): boolean {
    if (this.isBrowser || !this.responseInit) {
      return false;
    }

    this.responseInit.status = 301;
    const headers =
      this.responseInit.headers instanceof Headers ? this.responseInit.headers : new Headers(this.responseInit.headers);
    headers.set('Location', redirectUrl);
    this.responseInit.headers = headers;
    return true;
  }
}
