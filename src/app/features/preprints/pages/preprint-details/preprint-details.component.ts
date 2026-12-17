import { createDispatchMap, select, Store } from '@ngxs/store';

import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Button } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';

import { catchError, EMPTY, filter, map } from 'rxjs';

import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  HostBinding,
  inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { PREPRINT_PENDING_MODERATION_DETAIL } from '@core/constants/http-error-details.const';
import { ENVIRONMENT } from '@core/provider/environment.provider';
import { HelpScoutService } from '@core/services/help-scout.service';
import { PrerenderReadyService } from '@core/services/prerender-ready.service';
import { ClearCurrentProvider } from '@core/store/provider';
import { ReviewPermissions } from '@osf/shared/enums/review-permissions.enum';
import { ReviewActionTrigger } from '@osf/shared/enums/trigger-action.enum';
import { CustomDialogService } from '@osf/shared/services/custom-dialog.service';
import { DataciteService } from '@osf/shared/services/datacite/datacite.service';
import { LoaderService } from '@osf/shared/services/loader.service';
import { MetaTagsService } from '@osf/shared/services/meta-tags.service';
import { MetaTagsBuilderService } from '@osf/shared/services/meta-tags-builder.service';
import { SignpostingService } from '@osf/shared/services/signposting.service';
import { ToastService } from '@osf/shared/services/toast.service';
import { ContributorsSelectors } from '@osf/shared/stores/contributors';

import { AdditionalInfoComponent } from '../../components/preprint-details/additional-info/additional-info.component';
import { GeneralInformationComponent } from '../../components/preprint-details/general-information/general-information.component';
import { ModerationStatusBannerComponent } from '../../components/preprint-details/moderation-status-banner/moderation-status-banner.component';
import { PreprintFileSectionComponent } from '../../components/preprint-details/preprint-file-section/preprint-file-section.component';
import { PreprintMakeDecisionComponent } from '../../components/preprint-details/preprint-make-decision/preprint-make-decision.component';
import { PreprintMetricsInfoComponent } from '../../components/preprint-details/preprint-metrics-info/preprint-metrics-info.component';
import { PreprintTombstoneComponent } from '../../components/preprint-details/preprint-tombstone/preprint-tombstone.component';
import { PreprintWarningBannerComponent } from '../../components/preprint-details/preprint-warning-banner/preprint-warning-banner.component';
import { PreprintWithdrawDialogComponent } from '../../components/preprint-details/preprint-withdraw-dialog/preprint-withdraw-dialog.component';
import { ShareAndDownloadComponent } from '../../components/preprint-details/share-and-download/share-and-download.component';
import { StatusBannerComponent } from '../../components/preprint-details/status-banner/status-banner.component';
import { PreprintRequestMachineState, ProviderReviewsWorkflow, ReviewsState } from '../../enums';
import {
  FetchPreprintDetails,
  FetchPreprintRequestActions,
  FetchPreprintRequests,
  FetchPreprintReviewActions,
  PreprintSelectors,
  ResetPreprintState,
} from '../../store/preprint';
import { GetPreprintProviderById, PreprintProvidersSelectors } from '../../store/preprint-providers';
import { CreateNewVersion, PreprintStepperSelectors } from '../../store/preprint-stepper';

@Component({
  selector: 'osf-preprint-details',
  imports: [
    Button,
    Skeleton,
    Message,
    PreprintFileSectionComponent,
    ShareAndDownloadComponent,
    GeneralInformationComponent,
    AdditionalInfoComponent,
    StatusBannerComponent,
    PreprintTombstoneComponent,
    PreprintWarningBannerComponent,
    ModerationStatusBannerComponent,
    PreprintMakeDecisionComponent,
    PreprintMetricsInfoComponent,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './preprint-details.component.html',
  styleUrl: './preprint-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreprintDetailsComponent implements OnInit, OnDestroy {
  @HostBinding('class') classes = 'flex-1 flex flex-column w-full';

  private readonly helpScoutService = inject(HelpScoutService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  private readonly destroyRef = inject(DestroyRef);
  private readonly customDialogService = inject(CustomDialogService);
  private readonly translateService = inject(TranslateService);
  private readonly metaTags = inject(MetaTagsService);
  private readonly metaTagsBuilder = inject(MetaTagsBuilderService);
  private readonly dataciteService = inject(DataciteService);
  private readonly prerenderReady = inject(PrerenderReadyService);
  private readonly signpostingService = inject(SignpostingService);
  private readonly loaderService = inject(LoaderService);

  private readonly environment = inject(ENVIRONMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly providerId = toSignal(this.route.params.pipe(map((params) => params['providerId'])));
  private readonly preprintId = toSignal(this.route.params.pipe(map((params) => params['id'])));

  private readonly actions = createDispatchMap({
    getPreprintProviderById: GetPreprintProviderById,
    resetState: ResetPreprintState,
    fetchPreprintById: FetchPreprintDetails,
    createNewVersion: CreateNewVersion,
    fetchPreprintRequests: FetchPreprintRequests,
    fetchPreprintReviewActions: FetchPreprintReviewActions,
    fetchPreprintRequestActions: FetchPreprintRequestActions,
    clearCurrentProvider: ClearCurrentProvider,
  });

  preprintProvider = select(PreprintProvidersSelectors.getPreprintProviderDetails(this.providerId()));
  isPreprintProviderLoading = select(PreprintProvidersSelectors.isPreprintProviderDetailsLoading);
  preprint = select(PreprintSelectors.getPreprint);
  preprint$ = toObservable(this.preprint);
  isPreprintLoading = select(PreprintSelectors.isPreprintLoading);
  contributors = select(ContributorsSelectors.getBibliographicContributors);
  areContributorsLoading = select(ContributorsSelectors.isBibliographicContributorsLoading);
  reviewActions = select(PreprintSelectors.getPreprintReviewActions);
  areReviewActionsLoading = select(PreprintSelectors.arePreprintReviewActionsLoading);
  withdrawalRequests = select(PreprintSelectors.getPreprintRequests);
  areWithdrawalRequestsLoading = select(PreprintSelectors.arePreprintRequestsLoading);
  requestActions = select(PreprintSelectors.getPreprintRequestActions);
  areRequestActionsLoading = select(PreprintSelectors.arePreprintRequestActionsLoading);
  hasAdminAccess = select(PreprintSelectors.hasAdminAccess);
  hasWriteAccess = select(PreprintSelectors.hasWriteAccess);
  metrics = select(PreprintSelectors.getPreprintMetrics);
  areMetricsLoading = select(PreprintSelectors.arePreprintMetricsLoading);

  isPresentModeratorQueryParam = toSignal(this.route.queryParams.pipe(map((params) => params['mode'] === 'moderator')));
  defaultProvider = this.environment.defaultProvider;

  moderationMode = computed(() => {
    const provider = this.preprintProvider();
    return this.isPresentModeratorQueryParam() && provider?.permissions.includes(ReviewPermissions.ViewSubmissions);
  });

  latestAction = computed(() => {
    const actions = this.reviewActions().filter((action) => action.trigger !== ReviewActionTrigger.ReportSpam);
    return actions.length > 0 ? actions[0] : null;
  });

  latestWithdrawalRequest = computed(() => {
    const requests = this.withdrawalRequests();
    return requests.length > 0 ? requests[0] : null;
  });

  latestRequestAction = computed(() => {
    const actions = this.requestActions();
    return actions.length > 0 ? actions[0] : null;
  });

  constructor() {
    this.helpScoutService.setResourceType('preprint');
    this.prerenderReady.setNotReady();

    effect(() => {
      const preprint = this.preprint();
      const contributors = this.contributors();
      const isLoading = this.isPreprintLoading() || this.areContributorsLoading();

      if (!isLoading && preprint && contributors.length) {
        this.setMetaTags();
      }
    });
  }

  private preprintWithdrawableState = computed(() => {
    const preprint = this.preprint();
    if (!preprint) return false;
    return [ReviewsState.Accepted, ReviewsState.Pending].includes(preprint.reviewsState);
  });

  createNewVersionButtonVisible = computed(() => {
    const preprint = this.preprint();
    if (!preprint) return false;

    const preprintIsRejected = preprint.reviewsState === ReviewsState.Rejected;

    return this.hasAdminAccess() && (preprint.datePublished || preprintIsRejected) && preprint.isLatestVersion;
  });

  editButtonVisible = computed(() => {
    const provider = this.preprintProvider();
    const preprint = this.preprint();
    if (!provider || !preprint) return false;

    const providerIsPremod = provider.reviewsWorkflow === ProviderReviewsWorkflow.PreModeration;
    const preprintIsRejected = preprint.reviewsState === ReviewsState.Rejected;

    if (!this.hasWriteAccess()) {
      return false;
    }

    if (preprint.dateWithdrawn) {
      return false;
    }

    if (preprint.isLatestVersion || preprint.reviewsState === ReviewsState.Initial) {
      return true;
    }

    if (providerIsPremod) {
      if (preprint.reviewsState === ReviewsState.Pending) {
        return true;
      }

      if (preprintIsRejected && this.hasAdminAccess()) {
        return true;
      }
    }

    return !preprintIsRejected;
  });

  editButtonLabel = computed(() => {
    const providerIsPremod = this.preprintProvider()?.reviewsWorkflow === ProviderReviewsWorkflow.PreModeration;
    const preprintIsRejected = this.preprint()?.reviewsState === ReviewsState.Rejected;

    return providerIsPremod && preprintIsRejected && this.hasAdminAccess()
      ? 'common.buttons.editAndResubmit'
      : 'common.buttons.edit';
  });

  isPendingWithdrawal = computed(() => {
    const latestWithdrawalRequest = this.latestWithdrawalRequest();
    if (!latestWithdrawalRequest) return false;

    return latestWithdrawalRequest.machineState === PreprintRequestMachineState.Pending && !this.isWithdrawalRejected();
  });

  isWithdrawalRejected = computed(() => {
    const latestRequestActions = this.latestRequestAction();
    if (!latestRequestActions) return false;
    return latestRequestActions.trigger === 'reject';
  });

  withdrawalButtonVisible = computed(() => {
    if (this.areWithdrawalRequestsLoading() || this.areRequestActionsLoading()) return false;

    return (
      this.hasAdminAccess() &&
      this.preprintWithdrawableState() &&
      !this.isWithdrawalRejected() &&
      !this.isPendingWithdrawal()
    );
  });

  isOsfPreprint = computed(() => this.providerId() === this.defaultProvider);

  migratedPreprintUrl = computed(() => {
    const domain = this.preprintProvider()?.domain;
    const preprintId = this.preprint()?.id;
    if (!domain || !preprintId) {
      return '';
    }

    return new URL(`/preprint/${preprintId.replace('_', '/')}`, domain).href;
  });

  moderationStatusBannerVisible = computed(() => {
    return (
      this.moderationMode() &&
      this.preprint() &&
      !(
        this.isPreprintLoading() ||
        this.areReviewActionsLoading() ||
        this.areWithdrawalRequestsLoading() ||
        this.areRequestActionsLoading()
      )
    );
  });

  statusBannerVisible = computed(() => {
    const provider = this.preprintProvider();
    const preprint = this.preprint();
    if (
      !provider ||
      !preprint ||
      this.areWithdrawalRequestsLoading() ||
      this.areReviewActionsLoading() ||
      this.areRequestActionsLoading()
    )
      return false;

    return (
      provider.reviewsWorkflow &&
      preprint.isPublic &&
      this.hasWriteAccess() &&
      preprint.reviewsState !== ReviewsState.Initial &&
      !preprint.isPreprintOrphan
    );
  });

  ngOnInit(): void {
    const providerId = this.providerId();
    const preprintId = this.preprintId();

    if (providerId) {
      this.actions.getPreprintProviderById(providerId);
    }

    if (preprintId) {
      this.fetchPreprint(preprintId);
    }

    this.signpostingService.addSignposting(this.preprintId());

    this.dataciteService.logIdentifiableView(this.preprint$).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  ngOnDestroy(): void {
    if (this.isBrowser) {
      this.actions.resetState();
      this.actions.clearCurrentProvider();
    }

    this.signpostingService.removeSignpostingLinkTags();

    this.helpScoutService.unsetResourceType();
  }

  handleWithdrawClicked(): void {
    const provider = this.preprintProvider();
    const preprint = this.preprint();

    if (!provider || !preprint || preprint.isMigrated) {
      return;
    }

    this.customDialogService
      .open(PreprintWithdrawDialogComponent, {
        header: this.translateService.instant('preprints.details.withdrawDialog.title', {
          preprintWord: provider.preprintWord,
        }),
        width: '700px',
        data: { preprint, provider },
      })
      .onClose.pipe(takeUntilDestroyed(this.destroyRef), filter(Boolean))
      .subscribe(() => this.fetchPreprint(this.preprintId()));
  }

  editPreprintClicked(): void {
    const providerId = this.providerId();
    const preprintId = this.preprintId();

    if (!providerId || !preprintId || this.preprint()?.isMigrated) {
      return;
    }

    this.router.navigate(['preprints', providerId, 'edit', preprintId]);
  }

  createNewVersionClicked(): void {
    const preprintId = this.preprintId();

    if (!preprintId || this.preprint()?.isMigrated) {
      return;
    }

    this.loaderService.show();

    this.actions
      .createNewVersion(preprintId)
      .pipe(
        catchError((error: HttpErrorResponse) => {
          this.loaderService.hide();

          if (error.status === 409) {
            this.toastService.showError(error?.error?.errors[0]?.detail);
          }

          return EMPTY;
        })
      )
      .subscribe({
        complete: () => {
          this.loaderService.hide();

          const newVersionPreprint = this.store.selectSnapshot(PreprintStepperSelectors.getPreprint);
          if (newVersionPreprint?.id) {
            this.router.navigate(['preprints', this.providerId(), 'new-version', newVersionPreprint.id]);
          }
        },
      });
  }

  fetchPreprint(preprintId: string): void {
    if (!preprintId) {
      return;
    }

    this.prerenderReady.setNotReady();

    this.actions.fetchPreprintById(preprintId).subscribe({
      next: () => {
        this.checkAndSetVersionToTheUrl();

        if ((this.preprint()?.currentUserPermissions?.length ?? 0) > 0 || this.moderationMode()) {
          this.actions.fetchPreprintReviewActions();

          if (this.preprintWithdrawableState() && (this.hasAdminAccess() || this.moderationMode())) {
            this.actions.fetchPreprintRequests().subscribe({
              next: () => {
                const latestWithdrawalRequest = this.latestWithdrawalRequest();

                if (latestWithdrawalRequest) {
                  this.actions.fetchPreprintRequestActions(latestWithdrawalRequest.id);
                }
              },
            });
          }
        }
      },
      error: (error: HttpErrorResponse) => {
        if (error?.status === 403 && error.error?.errors?.[0]?.detail === PREPRINT_PENDING_MODERATION_DETAIL) {
          this.router.navigate(['/preprints', this.providerId(), preprintId, 'pending-moderation']);
        }
      },
    });
  }

  private setMetaTags() {
    const metaTags = this.metaTagsBuilder.buildPreprintMetaTagsData({
      providerId: this.providerId(),
      preprint: this.preprint(),
      contributors: this.contributors(),
    });

    this.metaTags.updateMetaTags(metaTags, this.destroyRef);
  }

  private checkAndSetVersionToTheUrl() {
    const currentUrl = this.router.url;
    const newPreprintId = this.preprint()?.id;

    if (!newPreprintId) {
      return;
    }

    const urlSegments = currentUrl.split('/');
    const preprintIdFromUrl = urlSegments[urlSegments.length - 1];

    if (preprintIdFromUrl !== newPreprintId) {
      this.router.navigate(['../', newPreprintId], {
        relativeTo: this.route,
        replaceUrl: true,
        queryParamsHandling: 'preserve',
      });
    }
  }
}
