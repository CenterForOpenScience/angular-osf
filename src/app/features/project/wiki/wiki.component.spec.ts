import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { BehaviorSubject, Subject } from 'rxjs';

import { Mock } from 'vitest';

import { PLATFORM_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { UserSelectors } from '@osf/core/store/user/user.selectors';
import { SubHeaderComponent } from '@osf/shared/components/sub-header/sub-header.component';
import { ViewOnlyLinkMessageComponent } from '@osf/shared/components/view-only-link-message/view-only-link-message.component';
import { CompareSectionComponent } from '@osf/shared/components/wiki/compare-section/compare-section.component';
import { EditSectionComponent } from '@osf/shared/components/wiki/edit-section/edit-section.component';
import { ViewSectionComponent } from '@osf/shared/components/wiki/view-section/view-section.component';
import { WikiListComponent } from '@osf/shared/components/wiki/wiki-list/wiki-list.component';
import { ResourceType } from '@osf/shared/enums/resource-type.enum';
import { WikiModes } from '@osf/shared/enums/wiki-modes.enum';
import { WikiModel } from '@osf/shared/models/wiki/wiki.model';
import { ToastService } from '@osf/shared/services/toast.service';
import { ViewOnlyLinkHelperService } from '@osf/shared/services/view-only-link-helper.service';
import { CurrentResourceSelectors } from '@osf/shared/stores/current-resource';
import {
  ClearWiki,
  CreateWiki,
  CreateWikiVersion,
  DeleteWiki,
  GetCompareVersionContent,
  GetComponentsWikiList,
  GetWikiList,
  GetWikiVersionContent,
  GetWikiVersions,
  SetCurrentWiki,
  ToggleMode,
  UpdateWikiPreviewContent,
  WikiSelectors,
} from '@osf/shared/stores/wiki';

import { provideOSFCore } from '@testing/osf.testing.provider';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import {
  BaseSetupOverrides,
  mergeSignalOverrides,
  provideMockStore,
  SignalOverride,
} from '@testing/providers/store-provider.mock';
import { ToastServiceMock, ToastServiceMockType } from '@testing/providers/toast-provider.mock';
import { ViewOnlyLinkHelperMock, ViewOnlyLinkHelperMockType } from '@testing/providers/view-only-link-helper.mock';

import { WikiComponent } from './wiki.component';

describe('WikiComponent', () => {
  let component: WikiComponent;
  let fixture: ComponentFixture<WikiComponent>;
  let store: Store;
  let dispatchMock: Mock;
  let router: RouterMockType;
  let toastService: ToastServiceMockType;
  let queryParams$: Subject<Record<string, string>>;
  let viewOnlyService: ViewOnlyLinkHelperMockType;

  const projectId$ = new BehaviorSubject<Record<string, string>>({ id: 'p1' });

  const mockWikiList: WikiModel[] = [{ id: 'w1', name: 'Home', kind: 'wiki' }];

  const defaultSignals: SignalOverride[] = [
    { selector: WikiSelectors.getWikiList, value: mockWikiList },
    { selector: WikiSelectors.getComponentsWikiList, value: [] },
    { selector: WikiSelectors.getWikiModes, value: { view: true, edit: false, compare: false } },
    { selector: WikiSelectors.getPreviewContent, value: '' },
    { selector: WikiSelectors.getWikiVersionContent, value: '' },
    { selector: WikiSelectors.getCompareVersionContent, value: '' },
    { selector: WikiSelectors.getWikiListLoading, value: false },
    { selector: WikiSelectors.getComponentsWikiListLoading, value: false },
    { selector: WikiSelectors.getCurrentWikiId, value: 'w1' },
    { selector: WikiSelectors.getWikiVersions, value: [] },
    { selector: WikiSelectors.getWikiVersionSubmitting, value: false },
    { selector: WikiSelectors.getWikiVersionsLoading, value: false },
    { selector: WikiSelectors.getCompareVersionsLoading, value: false },
    { selector: CurrentResourceSelectors.hasWriteAccess, value: true },
    { selector: UserSelectors.isProjectReadOnly, value: false },
  ];

  interface SetupOverrides extends BaseSetupOverrides {
    snapshotWikiId?: string;
    hasViewOnly?: boolean;
    platformId?: object | string;
  }

  function setup(overrides: SetupOverrides = {}) {
    queryParams$ = new Subject<Record<string, string>>();
    router = RouterMockBuilder.create().withUrl('/project/p1/wiki').build();
    toastService = ToastServiceMock.simple();
    viewOnlyService = ViewOnlyLinkHelperMock.simple(overrides.hasViewOnly ?? false);

    const routeBuilder = ActivatedRouteMockBuilder.create().withQueryParams(
      overrides.snapshotWikiId ? { wiki: overrides.snapshotWikiId } : {}
    );

    if (overrides.hasParent === false) {
      routeBuilder.withNoParent();
    } else {
      routeBuilder.withParentRoute({
        params: projectId$.asObservable(),
        snapshot: { params: projectId$.value } as Partial<ActivatedRoute['snapshot']>,
      } as Partial<ActivatedRoute>);
    }

    const route = routeBuilder.build();
    (route as Partial<ActivatedRoute>).queryParams = queryParams$.asObservable();
    (route.snapshot as { queryParams: Record<string, unknown> }).queryParams = overrides.snapshotWikiId
      ? { wiki: overrides.snapshotWikiId }
      : {};

    const signals = mergeSignalOverrides(defaultSignals, overrides.selectorOverrides);

    TestBed.configureTestingModule({
      imports: [
        WikiComponent,
        ...MockComponents(
          SubHeaderComponent,
          WikiListComponent,
          ViewSectionComponent,
          EditSectionComponent,
          CompareSectionComponent,
          ViewOnlyLinkMessageComponent
        ),
      ],
      providers: [
        provideOSFCore(),
        MockProvider(PLATFORM_ID, overrides.platformId ?? 'browser'),
        MockProvider(ActivatedRoute, route),
        MockProvider(ToastService, toastService),
        MockProvider(Router, router),
        MockProvider(ViewOnlyLinkHelperService, viewOnlyService),
        provideMockStore({ signals }),
      ],
    });

    store = TestBed.inject(Store);
    dispatchMock = store.dispatch as Mock;
    fixture = TestBed.createComponent(WikiComponent);
    component = fixture.componentInstance;
  }

  it('should dispatch initial wiki list actions and navigate when no wiki query param', async () => {
    setup({ snapshotWikiId: undefined });
    await fixture.whenStable();

    expect(dispatchMock).toHaveBeenCalledWith(new GetWikiList(ResourceType.Project, 'p1'));
    expect(dispatchMock).toHaveBeenCalledWith(new GetComponentsWikiList(ResourceType.Project, 'p1'));
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: expect.anything(),
      queryParams: { wiki: 'w1' },
      queryParamsHandling: 'merge',
    });
  });

  it('should not navigate to first wiki when wiki query param is already present', async () => {
    setup({ snapshotWikiId: 'w1' });
    await fixture.whenStable();

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('should not dispatch wiki list actions when parent route is missing', async () => {
    setup({ hasParent: false });
    await fixture.whenStable();

    expect(dispatchMock).not.toHaveBeenCalledWith(new GetWikiList(ResourceType.Project, 'p1'));
    expect(dispatchMock).not.toHaveBeenCalledWith(new GetComponentsWikiList(ResourceType.Project, 'p1'));
  });

  it('should set current wiki and fetch versions when queryParams emit wiki id', async () => {
    setup({ snapshotWikiId: undefined });
    await fixture.whenStable();
    dispatchMock.mockClear();

    queryParams$.next({ wiki: 'w2' });
    await fixture.whenStable();

    expect(dispatchMock).toHaveBeenCalledWith(new SetCurrentWiki('w2'));
    expect(dispatchMock).toHaveBeenCalledWith(new GetWikiVersions('w2'));
  });

  it('should create home wiki and navigate with empty id when list is empty and user has write access', async () => {
    setup({
      snapshotWikiId: undefined,
      selectorOverrides: [
        { selector: WikiSelectors.getWikiList, value: [] },
        { selector: CurrentResourceSelectors.hasWriteAccess, value: true },
      ],
    });
    await fixture.whenStable();

    expect(dispatchMock).toHaveBeenCalledWith(new CreateWiki(ResourceType.Project, 'p1', 'Home'));
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: expect.anything(),
      queryParams: { wiki: '' },
      queryParamsHandling: 'merge',
    });
  });

  it('should not create home wiki when list is empty and user lacks write access', async () => {
    setup({
      snapshotWikiId: undefined,
      selectorOverrides: [
        { selector: WikiSelectors.getWikiList, value: [] },
        { selector: CurrentResourceSelectors.hasWriteAccess, value: false },
      ],
    });
    await fixture.whenStable();

    expect(dispatchMock).not.toHaveBeenCalledWith(new CreateWiki(ResourceType.Project, 'p1', 'Home'));
  });

  it('should treat wiki list loading as list loading', async () => {
    setup({
      selectorOverrides: [{ selector: WikiSelectors.getWikiListLoading, value: true }],
    });
    await fixture.whenStable();

    expect(component.isWikiListLoading()).toBe(true);
  });

  it('should treat components wiki list loading as list loading', async () => {
    setup({
      selectorOverrides: [{ selector: WikiSelectors.getComponentsWikiListLoading, value: true }],
    });
    await fixture.whenStable();

    expect(component.isWikiListLoading()).toBe(true);
  });

  it('should treat wiki versions loading as compare loading', async () => {
    setup({
      selectorOverrides: [{ selector: WikiSelectors.getWikiVersionsLoading, value: true }],
    });
    await fixture.whenStable();

    expect(component.isCompareVersionLoading()).toBe(true);
  });

  it('should treat compare content loading as compare loading', async () => {
    setup({
      selectorOverrides: [{ selector: WikiSelectors.getCompareVersionsLoading, value: true }],
    });
    await fixture.whenStable();

    expect(component.isCompareVersionLoading()).toBe(true);
  });

  it('should expose hasViewOnly from view-only service', async () => {
    setup({ hasViewOnly: true });
    await fixture.whenStable();

    expect(component.hasViewOnly).toBe(true);
  });

  it('toggleMode should dispatch toggle action', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    component.toggleMode(WikiModes.Edit);

    expect(dispatchMock).toHaveBeenCalledWith(new ToggleMode(WikiModes.Edit));
  });

  it('updateWikiPreviewContent should dispatch update action', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    component.updateWikiPreviewContent('abc');

    expect(dispatchMock).toHaveBeenCalledWith(new UpdateWikiPreviewContent('abc'));
  });

  it('onCreateWiki should navigate to current wiki', async () => {
    setup();
    await fixture.whenStable();
    router.navigate.mockClear();

    component.onCreateWiki();

    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: expect.anything(),
      queryParams: { wiki: 'w1' },
      queryParamsHandling: 'merge',
    });
  });

  it('onDeleteWiki should dispatch delete and navigate to current wiki', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();
    router.navigate.mockClear();

    component.onDeleteWiki();
    await fixture.whenStable();

    expect(dispatchMock).toHaveBeenCalledWith(new DeleteWiki('w1'));
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: expect.anything(),
      queryParams: { wiki: 'w1' },
      queryParamsHandling: 'merge',
    });
  });

  it('onSaveContent should dispatch create version, show toast, and refresh versions', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    component.onSaveContent('content');
    await fixture.whenStable();

    expect(dispatchMock).toHaveBeenCalledWith(new CreateWikiVersion('w1', 'content'));
    expect(toastService.showSuccess).toHaveBeenCalledWith('project.wiki.version.successSaved');
    expect(dispatchMock).toHaveBeenCalledWith(new GetWikiVersions('w1'));
  });

  it('onSelectVersion should dispatch get version content', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    component.onSelectVersion('v1');

    expect(dispatchMock).toHaveBeenCalledWith(new GetWikiVersionContent('w1', 'v1'));
  });

  it('onSelectCompareVersion should dispatch get compare content', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    component.onSelectCompareVersion('v2');

    expect(dispatchMock).toHaveBeenCalledWith(new GetCompareVersionContent('w1', 'v2'));
  });

  it('should clear wiki on destroy in browser', async () => {
    setup();
    await fixture.whenStable();
    dispatchMock.mockClear();

    fixture.destroy();

    expect(dispatchMock).toHaveBeenCalledWith(new ClearWiki());
  });

  it('should not clear wiki on destroy outside browser', async () => {
    setup({ platformId: 'server' });
    await fixture.whenStable();
    dispatchMock.mockClear();

    fixture.destroy();

    expect(dispatchMock).not.toHaveBeenCalledWith(new ClearWiki());
  });

  it('should show disabled edit tooltip when isProjectReadOnly is true', async () => {
    setup({
      selectorOverrides: [{ selector: UserSelectors.isProjectReadOnly, value: true }],
    });
    await fixture.whenStable();

    expect(component.disabledEditTooltip()).toBe('common.errorMessages.actionUnavailable');
  });
});
