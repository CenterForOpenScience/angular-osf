import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { of } from 'rxjs';

import { Mock } from 'vitest';

import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';

import { ClearCurrentProvider } from '@core/store/provider';
import { SelectComponent } from '@osf/shared/components/select/select.component';
import { SubHeaderComponent } from '@osf/shared/components/sub-header/sub-header.component';
import { IS_MEDIUM } from '@osf/shared/helpers/breakpoints.tokens';
import { GetRegistryProvider } from '@osf/shared/stores/registration-provider';

import { provideOSFCore } from '@testing/osf.testing.provider';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder } from '@testing/providers/router-provider.mock';
import { BaseSetupOverrides, provideMockStore } from '@testing/providers/store-provider.mock';

import { RegistryModerationTab } from '../../enums';

import { RegistriesModerationComponent } from './registries-moderation.component';

interface SetupOverrides extends BaseSetupOverrides {
  tab?: RegistryModerationTab;
  hasFirstChild?: boolean;
}

describe('RegistriesModerationComponent', () => {
  function setup(overrides: SetupOverrides = {}) {
    const tab = overrides.tab ?? RegistryModerationTab.Pending;
    const hasFirstChild = overrides.hasFirstChild !== false;
    let routeBuilder = ActivatedRouteMockBuilder.create().withParams(
      overrides.routeParams ?? { providerId: 'provider-1' }
    );

    if (hasFirstChild) {
      routeBuilder = routeBuilder.withFirstChild((child) => child.withData({ tab }));
    }

    if (overrides.hasParent === false) {
      routeBuilder = routeBuilder.withNoParent();
    }

    const mockRouter = RouterMockBuilder.create().withUrl('/registries/moderation/pending').build();

    TestBed.configureTestingModule({
      imports: [RegistriesModerationComponent, ...MockComponents(SubHeaderComponent, SelectComponent)],
      providers: [
        provideOSFCore(),
        provideRouter([]),
        provideMockStore(),
        MockProvider(ActivatedRoute, routeBuilder.build()),
        MockProvider(Router, mockRouter),
        MockProvider(IS_MEDIUM, of(true)),
      ],
    });

    const fixture = TestBed.createComponent(RegistriesModerationComponent);
    const component = fixture.componentInstance;
    const store = TestBed.inject(Store);
    fixture.detectChanges();

    return { component, fixture, store, mockRouter };
  }

  it('should initialize selectedTab from first child route data', () => {
    const { component } = setup({ tab: RegistryModerationTab.Submitted });

    expect(component.selectedTab).toBe(RegistryModerationTab.Submitted);
  });

  it('should keep default selectedTab when first child route data is missing', () => {
    const { component } = setup({ hasFirstChild: false });

    expect(component.selectedTab).toBe(RegistryModerationTab.Pending);
  });

  it('should navigate to not-found when providerId is missing', () => {
    const { store, mockRouter } = setup({ routeParams: {} });

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/not-found']);
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(GetRegistryProvider));
  });

  it('should dispatch GetRegistryProvider on init when providerId exists', () => {
    const { store } = setup({ routeParams: { providerId: 'provider-1' } });

    expect(store.dispatch).toHaveBeenCalledWith(new GetRegistryProvider('provider-1'));
  });

  it('should dispatch ClearCurrentProvider on destroy', () => {
    const { fixture, store } = setup();
    (store.dispatch as Mock).mockClear();

    fixture.destroy();

    expect(store.dispatch).toHaveBeenCalledWith(new ClearCurrentProvider());
  });

  it('should update selected tab and navigate relative to route on tab change', () => {
    const { component, mockRouter } = setup();

    component.onTabChange(RegistryModerationTab.Moderators);

    expect(component.selectedTab).toBe(RegistryModerationTab.Moderators);
    expect(mockRouter.navigate).toHaveBeenCalledWith([RegistryModerationTab.Moderators], {
      relativeTo: TestBed.inject(ActivatedRoute),
    });
  });
});
