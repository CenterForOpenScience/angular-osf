import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { Mock } from 'vitest';

import { PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavigationEnd, ResolveStart, Router } from '@angular/router';

import { ENVIRONMENT } from '@core/provider/environment.provider';
import { DownloadCookieService } from '@core/services/download-cookie.service';
import { MaintenanceModeService } from '@core/services/maintenance-mode.service';
import { GetCurrentUser } from '@core/store/user';
import { GetEmails, UserEmailsSelectors } from '@core/store/user-emails';
import { AccountEmailModel } from '@osf/shared/models/emails/account-email.model';
import { CustomDialogService } from '@osf/shared/services/custom-dialog.service';

import { provideOSFCore } from '@testing/osf.testing.provider';
import { CustomDialogServiceMockBuilder } from '@testing/providers/custom-dialog-provider.mock';
import {
  DownloadCookieServiceMock,
  DownloadCookieServiceMockType,
} from '@testing/providers/download-cookie.service.mock';
import { LoaderServiceMock, provideLoaderServiceMock } from '@testing/providers/loader-service.mock';
import {
  MaintenanceModeServiceMock,
  MaintenanceModeServiceMockType,
} from '@testing/providers/maintenance-mode.service.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import { BaseSetupOverrides, mergeSignalOverrides, provideMockStore } from '@testing/providers/store-provider.mock';

import { ConfirmEmailComponent } from './shared/components/confirm-email/confirm-email.component';
import { FullScreenLoaderComponent } from './shared/components/full-screen-loader/full-screen-loader.component';
import { ToastComponent } from './shared/components/toast/toast.component';
import { AppComponent } from './app.component';

import { GoogleTagManagerService } from 'angular-google-tag-manager';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let component: AppComponent;
  let store: Store;
  let routerBuilder: RouterMockBuilder;
  let routerMock: RouterMockType;
  let loaderServiceMock: LoaderServiceMock;
  let customDialogServiceMock: ReturnType<CustomDialogServiceMockBuilder['build']>;
  let gtmServiceMock: { pushTag: Mock };
  let maintenanceModeServiceMock: MaintenanceModeServiceMockType;
  let downloadCookieServiceMock: DownloadCookieServiceMockType;

  const unverifiedEmail: AccountEmailModel = {
    id: 'email-1',
    emailAddress: 'test@example.com',
    confirmed: false,
    verified: false,
    primary: false,
    isMerge: false,
  };

  interface SetupOverrides extends BaseSetupOverrides {
    isBrowser?: boolean;
    unverifiedEmails?: AccountEmailModel[];
    googleTagManagerId?: string;
    isMaintenanceMode?: boolean;
  }

  function setup(overrides: SetupOverrides = {}) {
    routerBuilder = RouterMockBuilder.create().withUrl('/home');
    routerMock = routerBuilder.build();
    loaderServiceMock = new LoaderServiceMock();
    customDialogServiceMock = CustomDialogServiceMockBuilder.create().withDefaultOpen().build();
    gtmServiceMock = { pushTag: vi.fn() };
    maintenanceModeServiceMock = MaintenanceModeServiceMock.simple(overrides.isMaintenanceMode ?? false);
    downloadCookieServiceMock = DownloadCookieServiceMock.simple();

    TestBed.configureTestingModule({
      imports: [AppComponent, ...MockComponents(ToastComponent, FullScreenLoaderComponent)],
      providers: [
        provideOSFCore(),
        provideLoaderServiceMock(loaderServiceMock),
        MockProvider(Router, routerMock),
        MockProvider(CustomDialogService, customDialogServiceMock),
        MockProvider(GoogleTagManagerService, gtmServiceMock),
        MockProvider(MaintenanceModeService, maintenanceModeServiceMock),
        MockProvider(DownloadCookieService, downloadCookieServiceMock),
        MockProvider(PLATFORM_ID, overrides.isBrowser === false ? 'server' : 'browser'),
        provideMockStore({
          signals: mergeSignalOverrides(
            [
              {
                selector: UserEmailsSelectors.getUnverifiedEmails,
                value: overrides.unverifiedEmails ?? [],
              },
            ],
            overrides.selectorOverrides
          ),
        }),
      ],
    });

    if (overrides.googleTagManagerId !== undefined) {
      const environment = TestBed.inject(ENVIRONMENT);
      environment.googleTagManagerId = overrides.googleTagManagerId;
    }

    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;

    fixture.detectChanges();
  }

  it('should create', () => {
    setup();
    expect(component).toBeTruthy();
  });

  it('should dispatch current user and emails on init', () => {
    setup();
    expect(store.dispatch).toHaveBeenCalledWith(new GetCurrentUser());
    expect(store.dispatch).toHaveBeenCalledWith(new GetEmails());
  });

  it('should open confirm email dialog when unverified emails exist', () => {
    setup({ unverifiedEmails: [unverifiedEmail] });
    expect(customDialogServiceMock.open).toHaveBeenCalledWith(
      ConfirmEmailComponent,
      expect.objectContaining({
        header: 'home.confirmEmail.add.title',
        width: '448px',
        data: [unverifiedEmail],
      })
    );
  });

  it('should show loader on resolve start in browser', () => {
    setup();
    routerBuilder.emit(new ResolveStart(1, '/project/1', '/project/1', {} as any));
    fixture.detectChanges();
    expect(loaderServiceMock.show).toHaveBeenCalled();
  });

  it('should hide loader after navigation end delay in browser', () => {
    vi.useFakeTimers();
    setup();

    routerBuilder.emit(new NavigationEnd(2, '/a', '/a'));

    expect(loaderServiceMock.hide).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);
    fixture.detectChanges();

    expect(loaderServiceMock.hide).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('should push GTM page event on navigation end when id exists', () => {
    setup({ googleTagManagerId: 'GTM-TEST' });
    routerBuilder.emit(new NavigationEnd(3, '/preprints', '/preprints/osf/1'));
    fixture.detectChanges();
    expect(gtmServiceMock.pushTag).toHaveBeenCalledWith({
      event: 'page',
      pageName: '/preprints/osf/1',
    });
  });

  it('should probe maintenance mode once on init in browser', () => {
    setup();
    expect(maintenanceModeServiceMock.checkOnce).toHaveBeenCalledTimes(1);
  });

  it('should initialize download cookie refresh on init in browser', () => {
    setup();
    expect(downloadCookieServiceMock.initialize).toHaveBeenCalledTimes(1);
  });

  it('should render the maintenance overlay when maintenance mode is active', () => {
    setup({ isMaintenanceMode: true });
    expect(fixture.nativeElement.querySelector('.maintenance-overlay')).toBeTruthy();
  });

  it('should not render the maintenance overlay when maintenance mode is inactive', () => {
    setup();
    expect(fixture.nativeElement.querySelector('.maintenance-overlay')).toBeFalsy();
  });

  it('should not dispatch user session or subscribe to router events on server', () => {
    setup({ isBrowser: false });
    routerBuilder.emit(new ResolveStart(1, '/next', '/next', {} as any));
    routerBuilder.emit(new NavigationEnd(5, '/x', '/x'));
    fixture.detectChanges();
    expect(store.dispatch).not.toHaveBeenCalled();
    expect(maintenanceModeServiceMock.checkOnce).not.toHaveBeenCalled();
    expect(downloadCookieServiceMock.initialize).not.toHaveBeenCalled();
    expect(loaderServiceMock.show).not.toHaveBeenCalled();
    expect(loaderServiceMock.hide).not.toHaveBeenCalled();
    expect(gtmServiceMock.pushTag).not.toHaveBeenCalled();
  });
});
