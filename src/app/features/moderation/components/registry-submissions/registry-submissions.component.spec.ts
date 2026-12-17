import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { Mock } from 'vitest';

import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { CustomPaginatorComponent } from '@osf/shared/components/custom-paginator/custom-paginator.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { LoadingSpinnerComponent } from '@osf/shared/components/loading-spinner/loading-spinner.component';
import { SelectComponent } from '@osf/shared/components/select/select.component';
import { RegistrationReviewStates } from '@osf/shared/enums/registration-review-states.enum';
import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';

import { MOCK_REGISTRY_MODERATIONS } from '@testing/mocks/registry-moderation.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder } from '@testing/providers/router-provider.mock';
import { BaseSetupOverrides, mergeSignalOverrides, provideMockStore } from '@testing/providers/store-provider.mock';

import { RegistryModerationTab, RegistrySort, SubmissionReviewStatus } from '../../enums';
import {
  GetRegistrySubmissionContributors,
  GetRegistrySubmissionFunders,
  GetRegistrySubmissions,
  LoadMoreRegistrySubmissionContributors,
  RegistryModerationSelectors,
} from '../../store/registry-moderation';
import { RegistrySubmissionItemComponent } from '../registry-submission-item/registry-submission-item.component';

import { RegistrySubmissionsComponent } from './registry-submissions.component';

interface SetupOverrides extends BaseSetupOverrides {
  queryParams?: Record<string, string>;
  tab?: RegistryModerationTab;
}

describe('RegistrySubmissionsComponent', () => {
  const mockProviderId = 'test-provider-id';
  const mockSubmissions = MOCK_REGISTRY_MODERATIONS;

  const defaultSignals = [
    { selector: RegistryModerationSelectors.getRegistrySubmissions, value: mockSubmissions },
    { selector: RegistryModerationSelectors.areRegistrySubmissionLoading, value: false },
    { selector: RegistryModerationSelectors.getRegistrySubmissionTotalCount, value: 1 },
  ];

  function setup(overrides: SetupOverrides = {}): {
    component: RegistrySubmissionsComponent;
    store: Store;
    mockRouter: ReturnType<RouterMockBuilder['build']>;
  } {
    const tab = overrides.tab ?? RegistryModerationTab.Submitted;
    const defaultStatus =
      tab === RegistryModerationTab.Pending ? SubmissionReviewStatus.Pending : SubmissionReviewStatus.Accepted;
    const mockRouter = RouterMockBuilder.create().build();
    let routeBuilder = ActivatedRouteMockBuilder.create()
      .withData({ tab })
      .withQueryParams(overrides.queryParams ?? { status: defaultStatus });

    if (overrides.hasParent === false) {
      routeBuilder = routeBuilder.withNoParent();
    } else {
      routeBuilder = routeBuilder.withParams(overrides.routeParams ?? { providerId: mockProviderId });
    }

    TestBed.configureTestingModule({
      imports: [
        RegistrySubmissionsComponent,
        ...MockComponents(
          SelectComponent,
          IconComponent,
          LoadingSpinnerComponent,
          RegistrySubmissionItemComponent,
          CustomPaginatorComponent
        ),
      ],
      providers: [
        provideOSFCore(),
        MockProvider(Router, mockRouter),
        MockProvider(ActivatedRoute, routeBuilder.build()),
        provideMockStore({
          signals: mergeSignalOverrides(defaultSignals, overrides.selectorOverrides),
        }),
      ],
    });

    const fixture = TestBed.createComponent(RegistrySubmissionsComponent);
    const component = fixture.componentInstance;
    const store = TestBed.inject(Store);
    fixture.detectChanges();

    return { component, store, mockRouter };
  }

  it('should use submitted review options by default', () => {
    const { component } = setup({ tab: RegistryModerationTab.Submitted, queryParams: {} });

    expect(component.submissionReviewOptions.map((option) => option.value)).toEqual([
      SubmissionReviewStatus.Accepted,
      SubmissionReviewStatus.Embargo,
      SubmissionReviewStatus.Rejected,
      SubmissionReviewStatus.Removed,
    ]);
    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
  });

  it('should use pending review options for pending tab', () => {
    const { component } = setup({ tab: RegistryModerationTab.Pending, queryParams: {} });

    expect(component.submissionReviewOptions.map((option) => option.value)).toEqual([
      SubmissionReviewStatus.Pending,
      SubmissionReviewStatus.PendingUpdates,
      SubmissionReviewStatus.PendingWithdrawal,
    ]);
    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Pending);
  });

  it('should initialize review status from query params and fetch submissions', () => {
    const { component, store } = setup({ queryParams: { status: SubmissionReviewStatus.Embargo } });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Embargo);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Embargo, 1, RegistrySort.RegisteredNewest)
    );
  });

  it('should fall back to accepted when status query param is invalid on submitted tab', () => {
    const { component } = setup({
      tab: RegistryModerationTab.Submitted,
      queryParams: { status: 'invalid' },
    });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
  });

  it('should fall back to pending when status query param is invalid on pending tab', () => {
    const { component } = setup({
      tab: RegistryModerationTab.Pending,
      queryParams: { status: 'invalid' },
    });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Pending);
  });

  it('should ignore status query params that belong to another tab', () => {
    const { component } = setup({
      tab: RegistryModerationTab.Submitted,
      queryParams: { status: SubmissionReviewStatus.Pending },
    });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
  });

  it('should not fetch when provider id is missing', () => {
    const { store } = setup({ hasParent: false });

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(GetRegistrySubmissions));
  });

  it('should change review status, reset pagination, and fetch', () => {
    const { component, store, mockRouter } = setup();
    component.currentPage.set(3);
    component.first.set(20);
    (store.dispatch as Mock).mockClear();

    component.changeReviewStatus(SubmissionReviewStatus.Rejected);

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Rejected);
    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(mockRouter.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { status: SubmissionReviewStatus.Rejected },
      })
    );
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Rejected, 1, RegistrySort.RegisteredNewest)
    );
  });

  it('should not change review status when value is empty', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.changeReviewStatus('' as SubmissionReviewStatus);

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('should change sort, reset pagination, and fetch', () => {
    const { component, store } = setup();
    component.currentPage.set(3);
    component.first.set(20);
    (store.dispatch as Mock).mockClear();

    component.changeSort(RegistrySort.RegisteredOldest);

    expect(component.selectedSortOption()).toBe(RegistrySort.RegisteredOldest);
    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Accepted, 1, RegistrySort.RegisteredOldest)
    );
  });

  it('should handle page change and fetch', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.onPageChange({ page: 1, first: 10, rows: 10 });

    expect(component.currentPage()).toBe(2);
    expect(component.first()).toBe(10);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Accepted, 2, RegistrySort.RegisteredNewest)
    );
  });

  it('should default to page 1 when page is undefined', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.onPageChange({ page: undefined, first: 0, rows: 10 });

    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Accepted, 1, RegistrySort.RegisteredNewest)
    );
  });

  it('should default first to 0 when first is undefined', () => {
    const { component, store } = setup();
    component.first.set(20);
    (store.dispatch as Mock).mockClear();

    component.onPageChange({ page: 2, first: undefined, rows: 10 });

    expect(component.currentPage()).toBe(3);
    expect(component.first()).toBe(0);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetRegistrySubmissions(mockProviderId, SubmissionReviewStatus.Accepted, 3, RegistrySort.RegisteredNewest)
    );
  });

  it('should navigate to registration overview', () => {
    const { component, mockRouter } = setup();
    const mockItem = mockSubmissions[0];
    const expectedUrl = `/${mockItem.id}/overview?mode=moderator`;
    mockRouter.serializeUrl.mockReturnValue(expectedUrl);
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    component.navigateToRegistration(mockItem);

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/', mockItem.id, 'overview'], {
      queryParams: {
        mode: 'moderator',
        revisionId: null,
      },
    });
    expect(windowOpenSpy).toHaveBeenCalledWith(expectedUrl, '_blank');
  });

  it('should include revisionId when pending moderation and not pending review', () => {
    const { component, mockRouter } = setup();
    const mockItem = {
      ...mockSubmissions[0],
      revisionStatus: RevisionReviewStates.RevisionPendingModeration,
      reviewsState: RegistrationReviewStates.Accepted,
      revisionId: 'revision-99',
    };
    mockRouter.serializeUrl.mockReturnValue('/1/overview');
    vi.spyOn(window, 'open').mockImplementation(() => null);

    component.navigateToRegistration(mockItem);

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/', mockItem.id, 'overview'], {
      queryParams: {
        mode: 'moderator',
        revisionId: 'revision-99',
      },
    });
  });

  it('should omit revisionId when pending moderation and pending withdraw', () => {
    const { component, mockRouter } = setup();
    const mockItem = {
      ...mockSubmissions[0],
      revisionStatus: RevisionReviewStates.RevisionPendingModeration,
      reviewsState: RegistrationReviewStates.PendingWithdraw,
      revisionId: 'revision-99',
    };
    mockRouter.serializeUrl.mockReturnValue('/1/overview');
    vi.spyOn(window, 'open').mockImplementation(() => null);

    component.navigateToRegistration(mockItem);

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/', mockItem.id, 'overview'], {
      queryParams: {
        mode: 'moderator',
        revisionId: null,
      },
    });
  });

  it('should load additional data for a submission', () => {
    const { component, store } = setup();
    const mockItem = mockSubmissions[0];
    (store.dispatch as Mock).mockClear();

    component.loadAdditionalData(mockItem);

    expect(store.dispatch).toHaveBeenCalledWith(new GetRegistrySubmissionContributors(mockItem.id));
    expect(store.dispatch).toHaveBeenCalledWith(new GetRegistrySubmissionFunders(mockItem.id));
  });

  it('should load more contributors for a submission', () => {
    const { component, store } = setup();
    const mockItem = mockSubmissions[0];
    (store.dispatch as Mock).mockClear();

    component.loadMoreContributors(mockItem);

    expect(store.dispatch).toHaveBeenCalledWith(new LoadMoreRegistrySubmissionContributors(mockItem.id));
  });
});
