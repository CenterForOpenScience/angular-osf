import { TranslatePipe } from '@ngx-translate/core';

import { Button } from 'primeng/button';

import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { SelectComponent } from '@osf/shared/components/select/select.component';

import { RightControl, RightControlValueChange } from '../../models';

@Component({
  selector: 'osf-project-detail-setting-accordion',
  imports: [Button, SelectComponent, TranslatePipe],
  templateUrl: './project-detail-setting-accordion.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetailSettingAccordionComponent {
  emitValueChange = output<RightControlValueChange>();
  title = input<string>();
  rightControls = input.required<RightControl[] | undefined>();
  disabledRightControls = input(false);

  expanded = signal(false);

  toggle() {
    this.expanded.set(!this.expanded());
  }
}
