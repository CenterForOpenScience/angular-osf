import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { Mock } from 'vitest';

import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { CustomPaginatorComponent } from '@osf/shared/components/custom-paginator/custom-paginator.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { LoadingSpinnerComponent } from '@osf/shared/components/loading-spinner/loading-spinner.component';
import { SelectComponent } from '@osf/shared/components/select/select.component';

import { MOCK_PREPRINT_WITHDRAWAL_SUBMISSIONS } from '@testing/mocks/preprint-withdrawal-submission.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder } from '@testing/providers/router-provider.mock';
import { BaseSetupOverrides, mergeSignalOverrides, provideMockStore } from '@testing/providers/store-provider.mock';

import { PreprintSubmissionsSort, SubmissionReviewStatus } from '../../enums';
import {
  GetPreprintWithdrawalSubmissionContributors,
  GetPreprintWithdrawalSubmissions,
  LoadMorePreprintWithdrawalSubmissionContributors,
  PreprintModerationSelectors,
} from '../../store/preprint-moderation';
import { PreprintSubmissionItemComponent } from '../preprint-submission-item/preprint-submission-item.component';

import { PreprintWithdrawalSubmissionsComponent } from './preprint-withdrawal-submissions.component';

interface SetupOverrides extends BaseSetupOverrides {
  queryParams?: Record<string, string>;
}

describe('PreprintWithdrawalSubmissionsComponent', () => {
  const mockProviderId = 'test-provider-id';
  const mockSubmissions = MOCK_PREPRINT_WITHDRAWAL_SUBMISSIONS;

  const defaultSignals = [
    { selector: PreprintModerationSelectors.getPreprintWithdrawalSubmissions, value: mockSubmissions },
    { selector: PreprintModerationSelectors.arePreprintWithdrawalSubmissionsLoading, value: false },
    { selector: PreprintModerationSelectors.getPreprintWithdrawalSubmissionsPendingCount, value: 1 },
    { selector: PreprintModerationSelectors.getPreprintWithdrawalSubmissionsAcceptedCount, value: 0 },
    { selector: PreprintModerationSelectors.getPreprintWithdrawalSubmissionsRejectedCount, value: 0 },
  ];

  function setup(overrides: SetupOverrides = {}): {
    component: PreprintWithdrawalSubmissionsComponent;
    store: Store;
    mockRouter: ReturnType<RouterMockBuilder['build']>;
  } {
    const mockRouter = RouterMockBuilder.create().build();
    let routeBuilder = ActivatedRouteMockBuilder.create().withQueryParams(
      overrides.queryParams ?? { status: SubmissionReviewStatus.Pending }
    );

    if (overrides.hasParent === false) {
      routeBuilder = routeBuilder.withNoParent();
    } else {
      routeBuilder = routeBuilder.withParams(overrides.routeParams ?? { providerId: mockProviderId });
    }

    TestBed.configureTestingModule({
      imports: [
        PreprintWithdrawalSubmissionsComponent,
        ...MockComponents(
          SelectComponent,
          IconComponent,
          LoadingSpinnerComponent,
          PreprintSubmissionItemComponent,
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

    const fixture = TestBed.createComponent(PreprintWithdrawalSubmissionsComponent);
    const component = fixture.componentInstance;
    const store = TestBed.inject(Store);
    fixture.detectChanges();

    return { component, store, mockRouter };
  }

  it('should initialize review status from query params and fetch submissions', () => {
    const { component, store } = setup({ queryParams: { status: SubmissionReviewStatus.Accepted } });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissions(
        mockProviderId,
        SubmissionReviewStatus.Accepted,
        1,
        PreprintSubmissionsSort.Newest
      )
    );
  });

  it('should fall back to pending when status query param is invalid', () => {
    const { component } = setup({ queryParams: { status: 'invalid' } });

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Pending);
  });

  it('should not fetch when provider id is missing', () => {
    const { store } = setup({ hasParent: false });

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(GetPreprintWithdrawalSubmissions));
  });

  it('should compute review options and total count from store', () => {
    const { component } = setup();

    expect(component.totalCount()).toBe(1);
    expect(component.submissionReviewOptions()).toEqual([
      expect.objectContaining({ value: SubmissionReviewStatus.Pending, count: 1 }),
      expect.objectContaining({ value: SubmissionReviewStatus.Accepted, count: 0 }),
      expect.objectContaining({ value: SubmissionReviewStatus.Rejected, count: 0 }),
    ]);
  });

  it('should change review status, reset pagination, and fetch', () => {
    const { component, store, mockRouter } = setup();
    component.currentPage.set(3);
    component.first.set(20);
    (store.dispatch as Mock).mockClear();

    component.changeReviewStatus(SubmissionReviewStatus.Accepted);

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Accepted);
    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(mockRouter.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { status: SubmissionReviewStatus.Accepted },
      })
    );
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissions(
        mockProviderId,
        SubmissionReviewStatus.Accepted,
        1,
        PreprintSubmissionsSort.Newest
      )
    );
  });

  it('should not change review status when value is empty', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.changeReviewStatus('' as SubmissionReviewStatus);

    expect(component.selectedReviewOption()).toBe(SubmissionReviewStatus.Pending);
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it('should change sort, reset pagination, and fetch', () => {
    const { component, store } = setup();
    component.currentPage.set(3);
    component.first.set(20);
    (store.dispatch as Mock).mockClear();

    component.changeSort(PreprintSubmissionsSort.Oldest);

    expect(component.selectedSortOption()).toBe(PreprintSubmissionsSort.Oldest);
    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissions(
        mockProviderId,
        SubmissionReviewStatus.Pending,
        1,
        PreprintSubmissionsSort.Oldest
      )
    );
  });

  it('should handle page change and fetch', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.onPageChange({ page: 1, first: 10, rows: 10 });

    expect(component.currentPage()).toBe(2);
    expect(component.first()).toBe(10);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissions(
        mockProviderId,
        SubmissionReviewStatus.Pending,
        2,
        PreprintSubmissionsSort.Newest
      )
    );
  });

  it('should default to page 1 when page is undefined', () => {
    const { component, store } = setup();
    (store.dispatch as Mock).mockClear();

    component.onPageChange({ page: undefined, first: 0, rows: 10 });

    expect(component.currentPage()).toBe(1);
    expect(component.first()).toBe(0);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissions(
        mockProviderId,
        SubmissionReviewStatus.Pending,
        1,
        PreprintSubmissionsSort.Newest
      )
    );
  });

  it('should navigate to preprint', () => {
    const { component, mockRouter } = setup();
    const mockItem = mockSubmissions[0];
    const expectedUrl = `/preprints/${mockProviderId}/${mockItem.preprintId}?mode=moderator`;
    mockRouter.serializeUrl.mockReturnValue(expectedUrl);
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    component.navigateToPreprint(mockItem);

    expect(mockRouter.createUrlTree).toHaveBeenCalledWith(['/preprints/', mockProviderId, mockItem.preprintId], {
      queryParams: { mode: 'moderator' },
    });
    expect(windowOpenSpy).toHaveBeenCalledWith(expectedUrl, '_blank');
  });

  it('should load contributors for a withdrawal submission', () => {
    const { component, store } = setup();
    const mockItem = mockSubmissions[0];
    (store.dispatch as Mock).mockClear();

    component.loadContributors(mockItem);

    expect(store.dispatch).toHaveBeenCalledWith(
      new GetPreprintWithdrawalSubmissionContributors(mockItem.id, mockItem.preprintId)
    );
  });

  it('should load more contributors for a withdrawal submission', () => {
    const { component, store } = setup();
    const mockItem = mockSubmissions[0];
    (store.dispatch as Mock).mockClear();

    component.loadMoreContributors(mockItem);

    expect(store.dispatch).toHaveBeenCalledWith(
      new LoadMorePreprintWithdrawalSubmissionContributors(mockItem.id, mockItem.preprintId)
    );
  });
});
