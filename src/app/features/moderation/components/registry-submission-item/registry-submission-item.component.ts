import { TranslatePipe } from '@ngx-translate/core';

import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion';
import { Button } from 'primeng/button';

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { ContributorsListComponent } from '@osf/shared/components/contributors-list/contributors-list.component';
import { FunderAwardsListComponent } from '@osf/shared/components/funder-awards-list/funder-awards-list.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { TruncatedTextComponent } from '@osf/shared/components/truncated-text/truncated-text.component';
import { StopPropagationDirective } from '@osf/shared/directives/stop-propagation.directive';
import { ReviewActionTrigger } from '@osf/shared/enums/trigger-action.enum';
import { DateAgoPipe } from '@osf/shared/pipes/date-ago.pipe';

import { REGISTRY_ACTION_LABEL, ReviewStatusIcon } from '../../constants';
import { ActionStatus, SubmissionReviewStatus } from '../../enums';
import { RegistryModeration } from '../../models';

@Component({
  selector: 'osf-registry-submission-item',
  imports: [
    IconComponent,
    DateAgoPipe,
    Button,
    TranslatePipe,
    DatePipe,
    TruncatedTextComponent,
    Accordion,
    AccordionPanel,
    AccordionHeader,
    AccordionContent,
    ContributorsListComponent,
    FunderAwardsListComponent,
    StopPropagationDirective,
  ],
  templateUrl: './registry-submission-item.component.html',
  styleUrl: './registry-submission-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrySubmissionItemComponent {
  readonly status = input.required<SubmissionReviewStatus>();
  readonly submission = input.required<RegistryModeration>();
  readonly loadMoreContributors = output<void>();
  readonly loadAdditionalData = output<void>();
  readonly selected = output<void>();

  readonly reviewStatusIcon = ReviewStatusIcon;
  readonly registryActionLabel = REGISTRY_ACTION_LABEL;
  readonly registryActionState = ActionStatus;

  limitValue = 1;
  showAll = false;

  readonly isRejected = computed(() => this.status() === SubmissionReviewStatus.Rejected);

  readonly visibleActions = computed(() =>
    this.submission().actions.filter((action) => action.trigger !== ReviewActionTrigger.ReportSpam)
  );

  readonly detailsPanelId = computed(() => `registry-submission-details-${this.submission().id}`);

  readonly hasMoreContributors = computed(() => {
    const submission = this.submission();
    if (submission.contributors && submission.totalContributors) {
      return submission.contributors.length < submission.totalContributors;
    }

    return false;
  });

  toggleHistory() {
    this.showAll = !this.showAll;
  }

  handleOpen() {
    this.loadAdditionalData.emit();
  }
}
