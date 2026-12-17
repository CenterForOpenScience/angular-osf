import { MockComponent } from 'ng-mocks';

import { TreeNode } from 'primeng/api';
import { CheckboxChangeEvent } from 'primeng/checkbox';

import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubjectModel } from '@osf/shared/models/subject/subject.model';
import { SubjectsSelectors } from '@osf/shared/stores/subjects';

import { provideOSFCore } from '@testing/osf.testing.provider';
import { provideMockStore } from '@testing/providers/store-provider.mock';

import { SearchInputComponent } from '../search-input/search-input.component';

import { SubjectsComponent } from './subjects.component';

describe('SubjectsComponent', () => {
  let component: SubjectsComponent;
  let fixture: ComponentFixture<SubjectsComponent>;

  const mockParentSubject: SubjectModel = {
    id: 'parent-1',
    name: 'Parent Subject',
    children: [],
    parent: null,
  };

  const mockChildSubject: SubjectModel = {
    id: 'child-1',
    name: 'Child Subject',
    children: [],
    parent: mockParentSubject,
  };

  const mockSubjectWithChildren: SubjectModel = {
    id: 'parent-2',
    name: 'Parent with Children',
    children: [mockChildSubject],
    parent: null,
  };

  const mockSubjects: SubjectModel[] = [mockParentSubject, mockSubjectWithChildren];
  const mockSearchedSubjects: SubjectModel[] = [mockParentSubject, mockChildSubject];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SubjectsComponent, MockComponent(SearchInputComponent)],
      providers: [
        provideOSFCore(),
        provideMockStore({
          signals: [
            { selector: SubjectsSelectors.getSubjects, value: signal(mockSubjects) },
            { selector: SubjectsSelectors.getSubjectsLoading, value: signal(false) },
            { selector: SubjectsSelectors.getSearchedSubjects, value: signal(mockSearchedSubjects) },
            { selector: SubjectsSelectors.getSearchedSubjectsLoading, value: signal(false) },
          ],
        }),
      ],
    });

    fixture = TestBed.createComponent(SubjectsComponent);
    component = fixture.componentInstance;
  });

  it('should initialize FormControl with empty string', () => {
    expect(component.searchControl.value).toBe('');
  });

  it('should compute subjectsTree correctly', () => {
    fixture.detectChanges();
    const tree = component.subjectsTree();
    expect(tree.length).toBe(2);
    expect(tree[0].label).toBe('Parent Subject');
    expect(tree[0].data).toBe(mockParentSubject);
    expect(tree[0].key).toBe('parent-1');
    expect(tree[1].children?.length).toBe(1);
  });

  it('should compute selectedTree correctly', () => {
    fixture.componentRef.setInput('selected', [mockParentSubject]);
    fixture.detectChanges();
    const tree = component.selectedTree();
    expect(tree.length).toBe(1);
    expect(tree[0].label).toBe('Parent Subject');
    expect(tree[0].data).toBe(mockParentSubject);
  });

  it('should compute searchedList correctly with parents', () => {
    fixture.detectChanges();
    const list = component.searchedList();
    expect(list.length).toBe(2);
    expect(list[1]).toEqual([mockParentSubject, mockChildSubject]);
  });

  it('should compute childrenIdsMap correctly', () => {
    fixture.detectChanges();
    const map = component.childrenIdsMap();
    expect(map['parent-1']).toEqual(['child-1']);
    expect(map['child-1']).toEqual([]);
  });

  it('should update expanded state and emit loadChildren when loadNode is called with empty children', () => {
    const emitSpy = vi.spyOn(component.loadChildren, 'emit');
    const mockTreeNode: TreeNode = {
      data: { id: 'parent-1', children: [] },
    };

    component.loadNode(mockTreeNode);

    expect(component.subjectsTree().find((node) => node.key === 'parent-1')?.expanded).toBe(true);
    expect(emitSpy).toHaveBeenCalledWith('parent-1');
  });

  it('should not emit loadChildren when loadNode is called with non-empty children', () => {
    const emitSpy = vi.spyOn(component.loadChildren, 'emit');
    const mockTreeNode: TreeNode = {
      data: { id: 'parent-2', children: [mockChildSubject] },
    };

    component.loadNode(mockTreeNode);

    expect(component.subjectsTree().find((node) => node.key === 'parent-2')?.expanded).toBe(true);
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should update expanded state when collapseNode is called', () => {
    component.loadNode({ data: { id: 'parent-1', children: [] } });
    component.collapseNode({ data: { id: 'parent-1' } });

    expect(component.subjectsTree().find((node) => node.key === 'parent-1')?.expanded).toBe(false);
  });

  it('should emit updateSelection when selectSubject is called and readonly is false', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('readonly', false);
    fixture.detectChanges();

    component.selectSubject(mockParentSubject);

    expect(emitSpy).toHaveBeenCalledWith([mockParentSubject]);
  });

  it('should not emit updateSelection when selectSubject is called and readonly is true', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('readonly', true);
    fixture.detectChanges();

    component.selectSubject(mockParentSubject);

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should emit updateSelection when removeSubject is called and readonly is false', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('selected', [mockParentSubject]);
    fixture.componentRef.setInput('readonly', false);
    fixture.detectChanges();

    component.removeSubject(mockParentSubject);

    expect(emitSpy).toHaveBeenCalledWith([]);
  });

  it('should not emit updateSelection when removeSubject is called and readonly is true', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('selected', [mockParentSubject]);
    fixture.componentRef.setInput('readonly', true);
    fixture.detectChanges();

    component.removeSubject(mockParentSubject);

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should emit updateSelection when selectSearched is called with checked true', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('readonly', false);
    fixture.detectChanges();

    const mockEvent: CheckboxChangeEvent = { checked: true };

    component.selectSearched(mockEvent, [mockParentSubject]);

    expect(emitSpy).toHaveBeenCalledWith([mockParentSubject]);
  });

  it('should emit updateSelection when selectSearched is called with checked false', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('selected', [mockParentSubject, mockChildSubject]);
    fixture.componentRef.setInput('readonly', false);
    fixture.detectChanges();

    const mockEvent: CheckboxChangeEvent = { checked: false };

    component.selectSearched(mockEvent, [mockParentSubject, mockChildSubject]);

    expect(emitSpy).toHaveBeenCalledWith([mockParentSubject]);
  });

  it('should not emit updateSelection when selectSearched is called and readonly is true', () => {
    const emitSpy = vi.spyOn(component.updateSelection, 'emit');
    fixture.componentRef.setInput('readonly', true);
    fixture.detectChanges();

    const mockEvent: CheckboxChangeEvent = { checked: true };

    component.selectSearched(mockEvent, [mockParentSubject]);

    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('should return true for isChecked when all subjects are selected', () => {
    fixture.componentRef.setInput('selected', [mockParentSubject, mockChildSubject]);
    fixture.detectChanges();

    expect(component.isChecked([mockParentSubject, mockChildSubject])).toBe(true);
  });

  it('should return false for isChecked when not all subjects are selected', () => {
    fixture.componentRef.setInput('selected', [mockParentSubject]);
    fixture.detectChanges();

    expect(component.isChecked([mockParentSubject, mockChildSubject])).toBe(false);
  });

  it('should return false for isChecked when subjects array is empty', () => {
    fixture.detectChanges();

    expect(component.isChecked([])).toBe(false);
  });

  it('should emit searchChanged with debounce when searchControl value changes', () => {
    vi.useFakeTimers();
    const emitSpy = vi.spyOn(component.searchChanged, 'emit');

    try {
      component.searchControl.setValue('test search');
      vi.advanceTimersByTime(300);

      expect(emitSpy).toHaveBeenCalledWith('test search');
    } finally {
      vi.useRealTimers();
    }
  });
});
