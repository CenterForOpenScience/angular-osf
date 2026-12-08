import { TranslatePipe } from '@ngx-translate/core';

import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'osf-tags-list',
  imports: [Tag, Skeleton, TranslatePipe],
  templateUrl: './tags-list.component.html',
  styleUrl: './tags-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsListComponent {
  readonly tags = input<string[]>([]);
  readonly isLoading = input<boolean>(false);
  readonly clickable = input<boolean>(false);
  readonly emptyLabel = input<string>('common.labels.noTags');

  readonly tagClick = output<string>();

  onTagClick(tag: string): void {
    if (!this.clickable()) return;

    this.tagClick.emit(tag);
  }
}
