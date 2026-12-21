import { TranslatePipe } from '@ngx-translate/core';

import { Accordion, AccordionContent, AccordionHeader, AccordionPanel } from 'primeng/accordion';
import { Button } from 'primeng/button';

import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { RegistrationOverviewModel } from '@osf/features/registry/models';
import { RegistrationReviewStates } from '@osf/shared/enums/registration-review-states.enum';
import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';
import { SchemaResponse } from '@osf/shared/models/registration/schema-response.model';

@Component({
  selector: 'osf-registry-revisions',
  imports: [Accordion, AccordionPanel, AccordionHeader, AccordionContent, Button, TranslatePipe, RouterLink],
  templateUrl: './registry-revisions.component.html',
  styleUrl: './registry-revisions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex-1 flex' },
})
export class RegistryRevisionsComponent {
  readonly registry = input.required<RegistrationOverviewModel | null>();
  readonly schemaResponses = input.required<SchemaResponse[]>();
  readonly selectedRevisionIndex = model.required<number>();
  readonly unApprovedRevisionId = input<string | null>(null);
  readonly isSubmitting = input<boolean>(false);
  readonly canEdit = input<boolean>(false);

  readonly updateRegistration = output<string>();
  readonly continueUpdate = output<void>();

  readonly registryInProgress = computed(
    () => this.registry()?.revisionState === RevisionReviewStates.RevisionInProgress
  );

  readonly registryApproved = computed(() => this.registry()?.revisionState === RevisionReviewStates.Approved);

  readonly registryAcceptedUnapproved = computed(
    () =>
      this.registry()?.revisionState === RevisionReviewStates.Unapproved &&
      this.registry()?.reviewsState === RegistrationReviewStates.Accepted
  );

  readonly revisions = computed(() => {
    const schemaResponses = this.schemaResponses();
    const total = schemaResponses.length;

    return schemaResponses.map((response, index) => ({
      id: response.id,
      label: this.revisionLabel(index, total),
      version: total - index - 1,
    }));
  });

  startUpdateRegistration() {
    const registryId = this.registry()?.id;

    if (!registryId) {
      return;
    }

    this.updateRegistration.emit(registryId);
  }

  continueUpdateHandler(): void {
    this.continueUpdate.emit();
  }

  private revisionLabel(index: number, total: number): string {
    if (total === 1 || index === total - 1) {
      return 'registry.overview.original';
    }

    if (index === 0) {
      return 'registry.overview.latest';
    }

    return 'registry.overview.update';
  }
}
