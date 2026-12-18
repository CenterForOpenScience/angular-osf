import { select } from '@ngxs/store';

import { EMPTY, expand, filter, fromEvent, map, Observable, race, retry, switchMap, take, timer } from 'rxjs';

import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal, PLATFORM_ID, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';

import { bypassErrorInterceptorContext } from '@core/interceptors/error-interceptor.tokens';
import { DownloadCookieResponse } from '@core/models/download-cookie-response.model';
import { UserAuthState } from '@core/models/user-auth-state.model';
import { ENVIRONMENT } from '@core/provider/environment.provider';
import { UserSelectors } from '@core/store/user';

@Injectable({
  providedIn: 'root',
})
export class DownloadCookieService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly environment = inject(ENVIRONMENT);

  private readonly REFRESH_BUFFER_MS = 60_000;
  private readonly RETRY_BASE_MS = 60_000;
  private readonly RETRY_MAX_MS = 30 * 60_000;

  private readonly isAuthenticated = select(UserSelectors.isAuthenticated);
  private readonly isUserLoading = select(UserSelectors.getCurrentUserLoading);
  private readonly initialized = signal(false);

  private readonly isAnonymous = linkedSignal<UserAuthState, boolean>({
    source: () => ({ isAuthenticated: this.isAuthenticated(), isLoading: this.isUserLoading() }),
    computation: (state, previous) => (state.isLoading ? (previous?.value ?? false) : !state.isAuthenticated),
  });

  private readonly shouldRefresh = computed(() => this.initialized() && this.isAnonymous());

  private get apiUrl() {
    return `${this.environment.apiDomainUrl}/_/download_cookie/`;
  }

  constructor() {
    toObservable(this.shouldRefresh)
      .pipe(
        switchMap((shouldRefresh) => (shouldRefresh ? this.keepCookieFresh() : EMPTY)),
        takeUntilDestroyed()
      )
      .subscribe();
  }

  initialize(): void {
    if (this.isBrowser) {
      this.initialized.set(true);
    }
  }

  private keepCookieFresh(): Observable<number> {
    return this.fetchRefreshDelay().pipe(
      expand((delayMs) => this.waitForRefresh(delayMs).pipe(switchMap(() => this.fetchRefreshDelay())))
    );
  }

  private fetchRefreshDelay(): Observable<number> {
    return this.http.get<DownloadCookieResponse>(this.apiUrl, { context: bypassErrorInterceptorContext() }).pipe(
      retry({ count: 5, delay: (_, retryCount) => timer(this.getRetryDelay(retryCount)) }),
      map((response) => {
        const expiresIn = response.meta?.expires_in;
        return expiresIn && expiresIn > 0 ? this.getRefreshDelay(expiresIn) : this.REFRESH_BUFFER_MS;
      })
    );
  }

  private waitForRefresh(delayMs: number): Observable<unknown> {
    const refreshAt = Date.now() + delayMs;
    const visibleWhenOverdue$ = fromEvent(this.document, 'visibilitychange').pipe(
      filter(() => this.document.visibilityState === 'visible' && Date.now() >= refreshAt)
    );

    return race(timer(delayMs), visibleWhenOverdue$).pipe(take(1));
  }

  private getRefreshDelay(expiresInSeconds: number): number {
    const expiresInMs = expiresInSeconds * 1000;
    return Math.max(expiresInMs / 2, expiresInMs - this.REFRESH_BUFFER_MS);
  }

  private getRetryDelay(retryCount: number): number {
    return Math.min(this.RETRY_BASE_MS * 2 ** (retryCount - 1), this.RETRY_MAX_MS);
  }
}
