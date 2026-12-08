import { Store } from '@ngxs/store';

import { MockComponents } from 'ng-mocks';

import { Step, StepItem, StepPanel } from 'primeng/stepper';

import { Mock } from 'vitest';

import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddToCollectionSteps } from '@osf/features/collections/enums';
import { ProjectSelectorComponent } from '@osf/shared/components/project-selector/project-selector.component';
import { CollectionSubmissionWithGuid } from '@osf/shared/models/collections/collection-submissions.model';
import { ProjectModel } from '@osf/shared/models/projects/projects.model';
import { SetSelectedProject } from '@osf/shared/stores/projects';
import { CollectionsSelectors, GetUserCollectionSubmissions } from '@shared/stores/collections';
import { ProjectsSelectors } from '@shared/stores/projects/projects.selectors';

import { MOCK_PROJECT } from '@testing/mocks/project.mock';
import { MOCK_COLLECTION_SUBMISSION_WITH_GUID } from '@testing/mocks/submission.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import { provideMockStore } from '@testing/providers/store-provider.mock';

import { SelectProjectStepComponent } from './select-project-step.component';

describe('SelectProjectStepComponent', () => {
  let component: SelectProjectStepComponent;
  let fixture: ComponentFixture<SelectProjectStepComponent>;
  let store: Store;
  let selectedProjectSignal: WritableSignal<ProjectModel | null>;
  let submissionsSignal: WritableSignal<CollectionSubmissionWithGuid[]>;

  beforeEach(() => {
    selectedProjectSignal = signal(MOCK_PROJECT);
    submissionsSignal = signal([MOCK_COLLECTION_SUBMISSION_WITH_GUID]);

    TestBed.configureTestingModule({
      imports: [SelectProjectStepComponent, ...MockComponents(ProjectSelectorComponent, Step, StepItem, StepPanel)],
      providers: [
        provideOSFCore(),
        provideMockStore({
          signals: [
            { selector: ProjectsSelectors.getSelectedProject, value: selectedProjectSignal },
            { selector: CollectionsSelectors.getUserCollectionSubmissions, value: submissionsSignal },
          ],
        }),
      ],
    });

    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(SelectProjectStepComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('stepperActiveValue', AddToCollectionSteps.SelectProject);
    fixture.componentRef.setInput('targetStepValue', AddToCollectionSteps.SelectProject);
    fixture.componentRef.setInput('collectionId', 'collection-1');
    fixture.componentRef.setInput('isProjectReadOnly', false);
    fixture.detectChanges();
  });

  it('should create with required inputs', () => {
    expect(component).toBeTruthy();
    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.SelectProject);
    expect(component.targetStepValue()).toBe(AddToCollectionSteps.SelectProject);
    expect(component.collectionId()).toBe('collection-1');
    expect(component.isProjectReadOnly()).toBe(false);
  });

  it('should expose selected project from store', () => {
    expect(component.selectedProject()).toEqual(MOCK_PROJECT);
  });

  it('should expose null selected project when store has none', () => {
    selectedProjectSignal.set(null);

    expect(component.selectedProject()).toBeNull();
  });

  it('should compute excluded project ids from submissions', () => {
    expect(component.excludedProjectIds()).toEqual([MOCK_COLLECTION_SUBMISSION_WITH_GUID.nodeId]);
  });

  it('should compute empty excluded project ids when there are no submissions', () => {
    submissionsSignal.set([]);

    expect(component.excludedProjectIds()).toEqual([]);
  });

  it('should dispatch SetSelectedProject and emit when project changes', () => {
    (store.dispatch as Mock).mockClear();
    const projectSelectedSpy = vi.spyOn(component.projectSelected, 'emit');
    const stepChangeSpy = vi.spyOn(component.stepChange, 'emit');

    component.handleProjectChange(MOCK_PROJECT);

    expect(store.dispatch).toHaveBeenCalledWith(new SetSelectedProject(MOCK_PROJECT));
    expect(projectSelectedSpy).toHaveBeenCalled();
    expect(stepChangeSpy).toHaveBeenCalledWith(AddToCollectionSteps.ProjectMetadata);
  });

  it('should not dispatch or emit when project change is null', () => {
    (store.dispatch as Mock).mockClear();
    const projectSelectedSpy = vi.spyOn(component.projectSelected, 'emit');
    const stepChangeSpy = vi.spyOn(component.stepChange, 'emit');

    component.handleProjectChange(null);

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(SetSelectedProject));
    expect(projectSelectedSpy).not.toHaveBeenCalled();
    expect(stepChangeSpy).not.toHaveBeenCalled();
  });

  it('should dispatch GetUserCollectionSubmissions when projects are loaded', () => {
    (store.dispatch as Mock).mockClear();

    component.handleProjectsLoaded([MOCK_PROJECT]);

    expect(store.dispatch).toHaveBeenCalledWith(new GetUserCollectionSubmissions('collection-1', [MOCK_PROJECT.id]));
  });

  it('should not dispatch GetUserCollectionSubmissions when projects list is empty', () => {
    (store.dispatch as Mock).mockClear();

    component.handleProjectsLoaded([]);

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(GetUserCollectionSubmissions));
  });

  it('should not dispatch GetUserCollectionSubmissions when collection id is empty', () => {
    fixture.componentRef.setInput('collectionId', '');
    (store.dispatch as Mock).mockClear();

    component.handleProjectsLoaded([MOCK_PROJECT]);

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(GetUserCollectionSubmissions));
  });

  it('should emit stepChange with target step on handleEditStep', () => {
    const stepChangeSpy = vi.spyOn(component.stepChange, 'emit');

    component.handleEditStep();

    expect(stepChangeSpy).toHaveBeenCalledWith(AddToCollectionSteps.SelectProject);
  });

  it('should accept isProjectReadOnly input', () => {
    fixture.componentRef.setInput('isProjectReadOnly', true);

    expect(component.isProjectReadOnly()).toBe(true);
  });
});
