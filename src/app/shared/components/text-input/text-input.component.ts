import { TranslatePipe } from '@ngx-translate/core';

import { InputText } from 'primeng/inputtext';
import { Message } from 'primeng/message';

import { _IdGenerator } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { INPUT_VALIDATION_MESSAGES } from '@osf/shared/constants/input-validation-messages.const';
import { ValidationParams } from '@shared/models/validation-params.model';

@Component({
  selector: 'osf-text-input',
  imports: [TranslatePipe, InputText, Message, ReactiveFormsModule],
  templateUrl: './text-input.component.html',
  styleUrl: './text-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextInputComponent {
  private readonly idGenerator = inject(_IdGenerator);

  readonly control = input.required<FormControl>();
  readonly label = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly placeholder = input<string>('');
  readonly type = input<string>('text');
  readonly minLength = input<number>();
  readonly maxLength = input<number>();

  readonly inputId = input<string>(this.idGenerator.getId('osf-text-input-'));

  readonly errorId = computed(() => `${this.inputId()}-error`);

  hasError(): boolean {
    const control = this.control();
    return control.invalid && (control.touched || control.dirty);
  }

  getErrorMessage(): ValidationParams {
    const errors = this.control()?.errors;

    if (!errors) {
      return { key: '' };
    }

    if (errors['required']) {
      return { key: INPUT_VALIDATION_MESSAGES.required };
    }

    if (errors['email']) {
      return { key: INPUT_VALIDATION_MESSAGES.email };
    }

    if (errors['link']) {
      return { key: INPUT_VALIDATION_MESSAGES.link };
    }

    if (errors['maxlength'])
      return {
        key: INPUT_VALIDATION_MESSAGES.maxLength,
        params: { length: errors['maxlength'].requiredLength },
      };

    if (errors['minlength'])
      return {
        key: INPUT_VALIDATION_MESSAGES.minLength,
        params: { length: errors['minlength'].requiredLength },
      };

    return { key: INPUT_VALIDATION_MESSAGES.invalidInput };
  }
}
