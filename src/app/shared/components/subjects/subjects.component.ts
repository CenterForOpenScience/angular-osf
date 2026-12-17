import { select } from '@ngxs/store';

import { TranslatePipe } from '@ngx-translate/core';

import { TreeNode } from 'primeng/api';
import { Card } from 'primeng/card';
import { Checkbox, CheckboxChangeEvent } from 'primeng/checkbox';
import { Chip } from 'primeng/chip';
import { Skeleton } from 'primeng/skeleton';
import { Tree } from 'primeng/tree';

import { debounceTime, distinctUntilChanged } from 'rxjs';

import {
  afterEveryRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule } from '@angular/forms';

import { SubjectModel } from '@osf/shared/models/subject/subject.model';
import { SubjectsSelectors } from '@osf/shared/stores/subjects';

import { SearchInputComponent } from '../search-input/search-input.component';

@Component({
  selector: 'osf-subjects',
  imports: [Card, TranslatePipe, Chip, SearchInputComponent, Tree, Checkbox, Skeleton, FormsModule],
  templateUrl: './subjects.component.html',
  styleUrl: './subjects.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubjectsComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly areSubjectsUpdating = input<boolean>(false);
  readonly selected = input<SubjectModel[]>([]);
  readonly readonly = input<boolean>(false);

  readonly searchChanged = output<string>();
  readonly loadChildren = output<string>();
  readonly updateSelection = output<SubjectModel[]>();

  readonly subjects = select(SubjectsSelectors.getSubjects);
  readonly subjectsLoading = select(SubjectsSelectors.getSubjectsLoading);
  readonly searchedSubjects = select(SubjectsSelectors.getSearchedSubjects);
  readonly isSearching = select(SubjectsSelectors.getSearchedSubjectsLoading);

  readonly expanded = signal<Record<string, boolean>>({});
  readonly searchControl = new FormControl<string>('');

  readonly subjectsTree = computed(() => this.subjects().map((subject) => this.mapSubjectToTreeNode(subject)));
  readonly selectedTree = computed(() => this.selected().map((subject) => this.mapSubjectToTreeNode(subject)));
  readonly searchedList = computed(() => this.searchedSubjects().map((subject) => this.mapParentsSubject(subject)));
  readonly childrenIdsMap = computed(() => this.buildChildrenIdsMap(this.searchedSubjects()));

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.searchChanged.emit(value ?? '');
      });

    afterEveryRender({
      earlyRead: () => this.getUnlabeledTreeControls(),
      write: (controls) => controls.forEach(({ element, label }) => element.setAttribute('aria-label', label)),
    });
  }

  loadNode(event: TreeNode) {
    this.expanded.update((state) => ({ ...state, [event.data.id]: true }));
    if (event.data.children?.length === 0) {
      this.loadChildren.emit(event.data.id);
    }
  }

  collapseNode(event: TreeNode) {
    this.expanded.update((state) => ({ ...state, [event.data.id]: false }));
  }

  selectSubject(subject: SubjectModel) {
    if (this.readonly()) return;

    const childrenIds = this.getChildrenIds([subject]);
    const updatedSelection = [...this.selected().filter((s) => !childrenIds.includes(s.id)), subject];
    const parentSubjects = this.mapParentsSubject(subject.parent).filter(
      (p) => !updatedSelection.some((s) => s.id === p.id)
    );
    if (parentSubjects.length) {
      updatedSelection.push(...parentSubjects);
    }
    this.updateSelection.emit(updatedSelection);
  }

  removeSubject(subject: SubjectModel) {
    if (this.readonly()) return;

    const updatedSelection = this.selected().filter(
      (s) => s.id !== subject.id && !this.getChildrenIds([subject]).includes(s.id)
    );
    this.updateSelection.emit(updatedSelection);
  }

  selectSearched(event: CheckboxChangeEvent, subjects: SubjectModel[]) {
    if (this.readonly()) return;

    if (event.checked) {
      const map = new Map<string, SubjectModel>();
      [...this.selected(), ...subjects].forEach((subject) => map.set(subject.id, subject));
      this.updateSelection.emit([...map.values()]);
    } else {
      const currentSubject = subjects[subjects.length - 1];
      const childrenIds = this.childrenIdsMap()[currentSubject.id] ?? [];
      const updatedSelection = this.selected().filter((s) => s.id !== currentSubject.id && !childrenIds.includes(s.id));
      this.updateSelection.emit(updatedSelection);
    }
  }

  isChecked(subjects: SubjectModel[]): boolean {
    if (!subjects?.length) return false;

    const selectedIds = new Set(this.selected().map((s) => s.id));
    return subjects.every((s) => selectedIds.has(s.id));
  }

  private getChildrenIds(subjects: SubjectModel[]): string[] {
    return subjects.reduce((acc: string[], subject: SubjectModel) => {
      acc.push(subject.id);
      if (subject.children) {
        acc.push(...this.getChildrenIds(subject.children));
      }
      return acc;
    }, []);
  }

  private getUnlabeledTreeControls(): { element: HTMLElement; label: string }[] {
    const controls = this.host.nativeElement.querySelectorAll<HTMLElement>(
      '.p-tree .p-checkbox-input, .p-tree .p-tree-node-toggle-button'
    );
    const result: { element: HTMLElement; label: string }[] = [];

    for (const element of controls) {
      const label = element.closest('[role="treeitem"]')?.getAttribute('aria-label');
      if (label && element.getAttribute('aria-label') !== label) {
        result.push({ element, label });
      }
    }

    return result;
  }

  private mapSubjectToTreeNode(subject: SubjectModel): TreeNode {
    return {
      label: subject.name,
      data: subject,
      key: subject.id,
      children: subject.children?.map((child: SubjectModel) => this.mapSubjectToTreeNode(child)),
      leaf: !subject.children,
      expanded: this.expanded()[subject.id] ?? false,
    };
  }

  private mapParentsSubject(subject: SubjectModel | null | undefined, acc: SubjectModel[] = []): SubjectModel[] {
    if (!subject) {
      return acc.reverse();
    }

    acc.push(subject);
    return this.mapParentsSubject(subject.parent, acc);
  }

  private buildChildrenIdsMap(subjects: SubjectModel[]): Record<string, string[]> {
    const groupedByParent = new Map<string, SubjectModel[]>();
    subjects.forEach((s) => {
      if (s.parent?.id) {
        const arr = groupedByParent.get(s.parent.id) ?? [];
        arr.push(s);
        groupedByParent.set(s.parent.id, arr);
      }
    });

    const collectChildrenIds = (id: string): string[] => {
      const children = groupedByParent.get(id) ?? [];
      const ids = children.map((c) => c.id);
      for (const child of children) {
        ids.push(...collectChildrenIds(child.id));
      }
      return ids;
    };

    const result: Record<string, string[]> = {};
    subjects.forEach((s) => {
      result[s.id] = collectChildrenIds(s.id);
    });

    return result;
  }
}
