import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { By } from '@angular/platform-browser';

import { INPUT_VALIDATION_MESSAGES } from '@osf/shared/constants/input-validation-messages.const';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { TextInputComponent } from './text-input.component';

describe('TextInputComponent', () => {
  let component: TextInputComponent;
  let fixture: ComponentFixture<TextInputComponent>;
  let control: FormControl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TextInputComponent],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(TextInputComponent);
    component = fixture.componentInstance;
    control = new FormControl('');
    fixture.componentRef.setInput('control', control);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should derive errorId from inputId', () => {
    fixture.componentRef.setInput('inputId', 'custom-input');
    expect(component.errorId()).toBe('custom-input-error');
  });

  it('should report no error when control is invalid but pristine and untouched', () => {
    control.setValidators(Validators.required);
    control.updateValueAndValidity();

    expect(component.hasError()).toBe(false);
  });

  it('should report error when control is invalid and touched', () => {
    control.setValidators(Validators.required);
    control.updateValueAndValidity();
    control.markAsTouched();

    expect(component.hasError()).toBe(true);
  });

  it('should report error when control is invalid and dirty', () => {
    control.setValidators(Validators.required);
    control.updateValueAndValidity();
    control.markAsDirty();

    expect(component.hasError()).toBe(true);
  });

  it('should report no error when control is valid', () => {
    control.setValue('valid');
    control.markAsTouched();

    expect(component.hasError()).toBe(false);
  });

  it('should return empty key when control has no errors', () => {
    control.setValue('valid');
    expect(component.getErrorMessage()).toEqual({ key: '' });
  });

  it('should return required error message', () => {
    control.setValidators(Validators.required);
    control.updateValueAndValidity();

    expect(component.getErrorMessage()).toEqual({ key: INPUT_VALIDATION_MESSAGES.required });
  });

  it('should return email error message', () => {
    control.setValidators(Validators.email);
    control.setValue('invalid-email');

    expect(component.getErrorMessage()).toEqual({ key: INPUT_VALIDATION_MESSAGES.email });
  });

  it('should return link error message', () => {
    control.setErrors({ link: true });

    expect(component.getErrorMessage()).toEqual({ key: INPUT_VALIDATION_MESSAGES.link });
  });

  it('should return maxlength error message with params', () => {
    control.setErrors({ maxlength: { requiredLength: 10, actualLength: 35 } });

    expect(component.getErrorMessage()).toEqual({
      key: INPUT_VALIDATION_MESSAGES.maxLength,
      params: { length: 10 },
    });
  });

  it('should return minlength error message with params', () => {
    control.setErrors({ minlength: { requiredLength: 10, actualLength: 5 } });

    expect(component.getErrorMessage()).toEqual({
      key: INPUT_VALIDATION_MESSAGES.minLength,
      params: { length: 10 },
    });
  });

  it('should return invalidInput for unrecognized errors', () => {
    control.setErrors({ custom: true });

    expect(component.getErrorMessage()).toEqual({ key: INPUT_VALIDATION_MESSAGES.invalidInput });
  });

  it('should render label, aria attributes, and error message when invalid and touched', () => {
    fixture.componentRef.setInput('inputId', 'title-input');
    fixture.componentRef.setInput('label', 'common.labels.title');
    fixture.componentRef.setInput('ariaLabel', 'common.accessibility.title');
    control.setValidators(Validators.required);
    control.updateValueAndValidity();
    control.markAsTouched();
    fixture.detectChanges();

    const label = fixture.debugElement.query(By.css('label'));
    const input = fixture.debugElement.query(By.css('input'));
    const message = fixture.debugElement.query(By.css('p-message'));

    expect(label.nativeElement.getAttribute('for')).toBe('title-input');
    expect(input.nativeElement.getAttribute('aria-label')).toBeTruthy();
    expect(input.nativeElement.getAttribute('aria-invalid')).toBe('true');
    expect(input.nativeElement.getAttribute('aria-describedby')).toBe('title-input-error');
    expect(message.nativeElement.getAttribute('id')).toBe('title-input-error');
  });

  it('should not render error message when there is no error', () => {
    control.setValue('valid');
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('p-message'))).toBeNull();
    expect(fixture.debugElement.query(By.css('input')).nativeElement.getAttribute('aria-invalid')).toBeNull();
  });
});
