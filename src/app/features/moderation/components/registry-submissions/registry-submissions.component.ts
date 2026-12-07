import { createDispatchMap, select } from '@ngxs/store';

import { TranslatePipe } from '@ngx-translate/core';

import { PaginatorState } from 'primeng/paginator';
import { SelectButton } from 'primeng/selectbutton';

import { map, of } from 'rxjs';

import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { CustomPaginatorComponent } from '@osf/shared/components/custom-paginator/custom-paginator.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { LoadingSpinnerComponent } from '@osf/shared/components/loading-spinner/loading-spinner.component';
import { SelectComponent } from '@osf/shared/components/select/select.component';
import { RegistrationReviewStates } from '@osf/shared/enums/registration-review-states.enum';
import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';
import { Primitive } from '@osf/shared/helpers/types.helper';

import {
  PENDING_SUBMISSION_REVIEW_OPTIONS,
  REGISTRY_SORT_OPTIONS,
  SUBMITTED_SUBMISSION_REVIEW_OPTIONS,
} from '../../constants';
import { RegistryModerationTab, RegistrySort, SubmissionReviewStatus } from '../../enums';
import { RegistryModeration, SubmissionReviewOption } from '../../models';
import {
  GetRegistrySubmissionContributors,
  GetRegistrySubmissionFunders,
  GetRegistrySubmissions,
  LoadMoreRegistrySubmissionContributors,
  RegistryModerationSelectors,
} from '../../store/registry-moderation';
import { RegistrySubmissionItemComponent } from '../registry-submission-item/registry-submission-item.component';

@Component({
  selector: 'osf-registry-submissions',
  imports: [
    SelectButton,
    TranslatePipe,
    FormsModule,
    SelectComponent,
    IconComponent,
    TitleCasePipe,
    LoadingSpinnerComponent,
    RegistrySubmissionItemComponent,
    CustomPaginatorComponent,
  ],
  templateUrl: './registry-submissions.component.html',
  styleUrl: './registry-submissions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrySubmissionsComponent implements OnInit {
  readonly sortOptions = REGISTRY_SORT_OPTIONS;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly providerId = toSignal(
    this.route.parent?.params.pipe(map((params) => params['providerId'])) ?? of(undefined)
  );

  private readonly actions = createDispatchMap({
    getRegistrySubmissions: GetRegistrySubmissions,
    getRegistrySubmissionContributors: GetRegistrySubmissionContributors,
    loadMoreRegistrySubmissionContributors: LoadMoreRegistrySubmissionContributors,
    getRegistrySubmissionFunders: GetRegistrySubmissionFunders,
  });

  readonly submissionReviewOptions = this.resolveReviewOptions();
  readonly submissions = select(RegistryModerationSelectors.getRegistrySubmissions);
  readonly isLoading = select(RegistryModerationSelectors.areRegistrySubmissionLoading);
  readonly totalCount = select(RegistryModerationSelectors.getRegistrySubmissionTotalCount);

  readonly currentPage = signal(1);
  readonly pageSize = signal(10);
  readonly first = signal(0);
  readonly selectedSortOption = signal(RegistrySort.RegisteredNewest);
  readonly selectedReviewOption = signal(this.submissionReviewOptions[0].value);

  ngOnInit(): void {
    this.getStatusFromQueryParams();
    this.fetchSubmissions();
  }

  changeReviewStatus(value: SubmissionReviewStatus): void {
    if (!value) return;

    this.selectedReviewOption.set(value);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: value },
      queryParamsHandling: 'merge',
    });

    this.resetPagination();
    this.fetchSubmissions();
  }

  changeSort(value: Primitive): void {
    this.selectedSortOption.set(value as RegistrySort);
    this.resetPagination();
    this.fetchSubmissions();
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage.set(event.page ? event.page + 1 : 1);
    this.first.set(event.first ?? 0);
    this.fetchSubmissions();
  }

  navigateToRegistration(item: RegistryModeration) {
    const isPendingModeration = item.revisionStatus === RevisionReviewStates.RevisionPendingModeration;
    const isPending =
      item.reviewsState === RegistrationReviewStates.Pending ||
      item.reviewsState === RegistrationReviewStates.PendingWithdraw;

    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/', item.id, 'overview'], {
        queryParams: {
          mode: 'moderator',
          revisionId: isPendingModeration && !isPending ? item.revisionId : null,
        },
      })
    );

    window.open(url, '_blank');
  }

  loadMoreContributors(item: RegistryModeration) {
    this.actions.loadMoreRegistrySubmissionContributors(item.id);
  }

  loadAdditionalData(item: RegistryModeration) {
    this.actions.getRegistrySubmissionContributors(item.id);
    this.actions.getRegistrySubmissionFunders(item.id);
  }

  private resolveReviewOptions(): SubmissionReviewOption[] {
    return this.route.snapshot.data['tab'] === RegistryModerationTab.Pending
      ? PENDING_SUBMISSION_REVIEW_OPTIONS
      : SUBMITTED_SUBMISSION_REVIEW_OPTIONS;
  }

  private getStatusFromQueryParams() {
    const statusParam = this.route.snapshot.queryParams['status'];
    const isValidStatus = this.submissionReviewOptions.some((option) => option.value === statusParam);

    if (isValidStatus) {
      this.selectedReviewOption.set(statusParam);
    }
  }

  private resetPagination(): void {
    this.currentPage.set(1);
    this.first.set(0);
  }

  private fetchSubmissions(): void {
    const providerId = this.providerId();

    if (!providerId) return;

    this.actions.getRegistrySubmissions(
      providerId,
      this.selectedReviewOption(),
      this.currentPage(),
      this.selectedSortOption()
    );
  }
}
