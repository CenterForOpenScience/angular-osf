import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { TagsListComponent } from './tags-list.component';

describe('TagsListComponent', () => {
  let component: TagsListComponent;
  let fixture: ComponentFixture<TagsListComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TagsListComponent],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(TagsListComponent);
    component = fixture.componentInstance;
  });

  it('should have default input values', () => {
    expect(component.tags()).toEqual([]);
    expect(component.isLoading()).toBe(false);
    expect(component.clickable()).toBe(false);
    expect(component.emptyLabel()).toBe('common.labels.noTags');
  });

  it('should set tags input correctly', () => {
    const mockTags = ['tag1', 'tag2', 'tag3'];
    fixture.componentRef.setInput('tags', mockTags);

    expect(component.tags()).toEqual(mockTags);
  });

  it('should set isLoading input correctly', () => {
    fixture.componentRef.setInput('isLoading', true);

    expect(component.isLoading()).toBe(true);
  });

  it('should set clickable input correctly', () => {
    fixture.componentRef.setInput('clickable', true);

    expect(component.clickable()).toBe(true);
  });

  it('should set emptyLabel input correctly', () => {
    fixture.componentRef.setInput('emptyLabel', 'common.labels.none');

    expect(component.emptyLabel()).toBe('common.labels.none');
  });

  it('should render tags when tags array has items and isLoading is false', () => {
    const mockTags = ['tag1', 'tag2', 'tag3'];
    fixture.componentRef.setInput('tags', mockTags);
    fixture.componentRef.setInput('isLoading', false);
    fixture.detectChanges();

    const tagElements = fixture.debugElement.queryAll(By.css('[data-test-tags-list-tag]'));
    expect(tagElements.length).toBe(3);
  });

  it('should render empty label when tags array is empty and isLoading is false', () => {
    fixture.componentRef.setInput('tags', []);
    fixture.componentRef.setInput('isLoading', false);
    fixture.detectChanges();

    const emptyElement = fixture.debugElement.query(By.css('[data-test-tags-list-empty]'));
    expect(emptyElement).toBeTruthy();
    expect(emptyElement.nativeElement.textContent).toContain('common.labels.noTags');
  });

  it('should render custom empty label', () => {
    fixture.componentRef.setInput('tags', []);
    fixture.componentRef.setInput('emptyLabel', 'common.labels.none');
    fixture.detectChanges();

    const emptyElement = fixture.debugElement.query(By.css('[data-test-tags-list-empty]'));
    expect(emptyElement.nativeElement.textContent).toContain('common.labels.none');
  });

  it('should show skeleton and not tags when isLoading is true', () => {
    fixture.componentRef.setInput('tags', ['tag1']);
    fixture.componentRef.setInput('isLoading', true);
    fixture.detectChanges();

    const skeleton = fixture.debugElement.query(By.css('[data-test-tags-list-loading]'));
    const tagElements = fixture.debugElement.queryAll(By.css('[data-test-tags-list-tag]'));

    expect(skeleton).toBeTruthy();
    expect(tagElements.length).toBe(0);
  });

  it('should emit tagClick when clickable and tag is clicked', () => {
    const mockTags = ['tag1', 'tag2', 'tag3'];
    fixture.componentRef.setInput('tags', mockTags);
    fixture.componentRef.setInput('clickable', true);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(component.tagClick, 'emit');
    const tagElements = fixture.debugElement.queryAll(By.css('[data-test-tags-list-tag]'));

    tagElements[0].triggerEventHandler('click', null);

    expect(emitSpy).toHaveBeenCalledTimes(1);
    expect(emitSpy).toHaveBeenCalledWith('tag1');
  });

  it('should not emit tagClick when not clickable and tag is clicked', () => {
    const mockTags = ['tag1', 'tag2'];
    fixture.componentRef.setInput('tags', mockTags);
    fixture.componentRef.setInput('clickable', false);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(component.tagClick, 'emit');
    const tagElements = fixture.debugElement.queryAll(By.css('[data-test-tags-list-tag]'));

    tagElements[0].triggerEventHandler('click', null);

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should apply clickable classes when clickable is true', () => {
    fixture.componentRef.setInput('tags', ['tag1']);
    fixture.componentRef.setInput('clickable', true);
    fixture.detectChanges();

    const tagElement = fixture.debugElement.query(By.css('[data-test-tags-list-tag]'));
    expect(tagElement.nativeElement.className).toContain('cursor-pointer');
    expect(tagElement.nativeElement.className).toContain('hover:bg-primary-100');
  });

  it('should not apply clickable classes when clickable is false', () => {
    fixture.componentRef.setInput('tags', ['tag1']);
    fixture.componentRef.setInput('clickable', false);
    fixture.detectChanges();

    const tagElement = fixture.debugElement.query(By.css('[data-test-tags-list-tag]'));
    expect(tagElement.nativeElement.className).not.toContain('cursor-pointer');
  });
});
