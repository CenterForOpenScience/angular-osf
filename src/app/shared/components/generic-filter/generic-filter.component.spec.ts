import { MockComponent } from 'ng-mocks';

import { MultiSelectChangeEvent } from 'primeng/multiselect';

import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { FilterOption } from '@osf/shared/models/search/discoverable-filter.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { LoadingSpinnerComponent } from '../loading-spinner/loading-spinner.component';

import { GenericFilterComponent } from './generic-filter.component';

describe('GenericFilterComponent', () => {
  let component: GenericFilterComponent;
  let fixture: ComponentFixture<GenericFilterComponent>;
  let componentRef: ComponentRef<GenericFilterComponent>;

  const mockOptions: FilterOption[] = [
    { label: 'Option 1', value: 'value1', cardSearchResultCount: 10 },
    { label: 'Option 2', value: 'value2', cardSearchResultCount: 20 },
    { label: 'Option 3', value: 'value3', cardSearchResultCount: 30 },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [GenericFilterComponent, MockComponent(LoadingSpinnerComponent)],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(GenericFilterComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should show loading spinner when isLoading is true', () => {
    componentRef.setInput('isLoading', true);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('osf-loading-spinner'))).toBeTruthy();
    expect(fixture.debugElement.query(By.css('p-multiselect'))).toBeFalsy();
  });

  it('should show multiselect when isLoading is false', () => {
    componentRef.setInput('isLoading', false);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('osf-loading-spinner'))).toBeFalsy();
    expect(fixture.debugElement.query(By.css('p-multiselect'))).toBeTruthy();
  });

  it('should set multiselect aria-label from label input', () => {
    componentRef.setInput('label', 'Subject');
    fixture.detectChanges();

    const multiSelect = fixture.debugElement.query(By.css('p-multiselect'));
    expect(multiSelect.componentInstance.ariaLabel).toBe('Subject');
  });

  it('should return base options when there are no search results', () => {
    componentRef.setInput('options', mockOptions);
    fixture.detectChanges();

    expect(component.filterOptions()).toEqual(mockOptions);
  });

  it('should merge search results with base options', () => {
    componentRef.setInput('options', [mockOptions[0]]);
    componentRef.setInput('searchResults', [mockOptions[1]]);
    fixture.detectChanges();

    expect(component.filterOptions()).toEqual([mockOptions[1], mockOptions[0]]);
  });

  it('should compute selectedOptionValues from selectedOptions', () => {
    componentRef.setInput('selectedOptions', [mockOptions[0], mockOptions[2]]);
    fixture.detectChanges();

    expect(component.selectedOptionValues()).toEqual(['value1', 'value3']);
  });

  it('should emit selectedOptionsChanged on multi select change', () => {
    const spy = vi.fn();
    component.selectedOptionsChanged.subscribe(spy);
    componentRef.setInput('options', mockOptions);
    fixture.detectChanges();

    const event = { value: ['value1', 'value2'] } as MultiSelectChangeEvent;
    component.onMultiChange(event);

    expect(spy).toHaveBeenCalledWith([mockOptions[0], mockOptions[1]]);
  });

  it('should emit empty selection when multi select value is empty', () => {
    const spy = vi.fn();
    component.selectedOptionsChanged.subscribe(spy);

    const event = { value: [] } as MultiSelectChangeEvent;
    component.onMultiChange(event);

    expect(spy).toHaveBeenCalledWith([]);
  });
});
