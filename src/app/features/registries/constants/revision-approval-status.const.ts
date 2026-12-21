import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';
import { MessageStatusInfo } from '@osf/shared/models/message-status-info.model';

export const REVISION_APPROVAL_STATUS_BY_STATE: Partial<Record<RevisionReviewStates, MessageStatusInfo>> = {
  [RevisionReviewStates.Unapproved]: {
    label: 'registries.justification.waitingOnOtherAdmins',
    severity: 'warn',
    icon: 'fas fa-triangle-exclamation',
  },
  [RevisionReviewStates.RevisionPendingModeration]: {
    label: 'registries.justification.pendingModeration',
    severity: 'warn',
    icon: 'fas fa-triangle-exclamation',
  },
  [RevisionReviewStates.Approved]: {
    label: 'registries.justification.updateApproved',
    severity: 'success',
    icon: 'fas fa-circle-check',
  },
};

export const REVISION_REJECTED_STATUS: MessageStatusInfo = {
  label: 'registries.justification.updateRejected',
  severity: 'error',
  icon: 'fas fa-circle-exclamation',
};
