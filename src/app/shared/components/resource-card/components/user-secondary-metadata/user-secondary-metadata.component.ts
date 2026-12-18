import { TranslatePipe } from '@ngx-translate/core';

import { Skeleton } from 'primeng/skeleton';

import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { UserRelatedCounts } from '@osf/shared/models/user-related-counts/user-related-counts.model';

@Component({
  selector: 'osf-user-secondary-metadata',
  imports: [TranslatePipe, Skeleton],
  templateUrl: './user-secondary-metadata.component.html',
  styleUrl: './user-secondary-metadata.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserSecondaryMetadataComponent {
  isDataLoading = input<boolean>(true);
  userRelatedCounts = input<UserRelatedCounts | null>(null);
}
