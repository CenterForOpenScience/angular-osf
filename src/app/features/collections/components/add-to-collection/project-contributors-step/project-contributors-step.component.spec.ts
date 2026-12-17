import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { Step, StepItem, StepPanel } from 'primeng/stepper';

import { of } from 'rxjs';

import { Mock } from 'vitest';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { UserSelectors } from '@core/store/user';
import { AddToCollectionSteps } from '@osf/features/collections/enums';
import { AddContributorDialogComponent } from '@osf/shared/components/contributors/add-contributor-dialog/add-contributor-dialog.component';
import { AddUnregisteredContributorDialogComponent } from '@osf/shared/components/contributors/add-unregistered-contributor-dialog/add-unregistered-contributor-dialog.component';
import { ContributorsTableComponent } from '@osf/shared/components/contributors/contributors-table/contributors-table.component';
import { InfoIconComponent } from '@osf/shared/components/info-icon/info-icon.component';
import { AddContributorType } from '@osf/shared/enums/contributors/add-contributor-type.enum';
import { ResourceType } from '@osf/shared/enums/resource-type.enum';
import { ContributorModel } from '@osf/shared/models/contributors/contributor.model';
import { CustomConfirmationService } from '@osf/shared/services/custom-confirmation.service';
import { CustomDialogService } from '@osf/shared/services/custom-dialog.service';
import { ToastService } from '@osf/shared/services/toast.service';
import {
  BulkAddContributors,
  BulkUpdateContributors,
  ContributorsSelectors,
  DeleteContributor,
  LoadMoreContributors,
} from '@osf/shared/stores/contributors';
import { ProjectsSelectors } from '@osf/shared/stores/projects';

import {
  MOCK_CONTRIBUTOR,
  MOCK_CONTRIBUTOR_ADD,
  MOCK_CONTRIBUTOR_WITHOUT_HISTORY,
} from '@testing/mocks/contributors.mock';
import { MOCK_USER } from '@testing/mocks/data.mock';
import { MOCK_PROJECT } from '@testing/mocks/project.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import {
  CustomConfirmationServiceMock,
  CustomConfirmationServiceMockType,
} from '@testing/providers/custom-confirmation-provider.mock';
import { CustomDialogServiceMock, CustomDialogServiceMockType } from '@testing/providers/custom-dialog-provider.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import {
  BaseSetupOverrides,
  mergeSignalOverrides,
  provideMockStore,
  SignalOverride,
} from '@testing/providers/store-provider.mock';
import { ToastServiceMock, ToastServiceMockType } from '@testing/providers/toast-provider.mock';

import { ProjectContributorsStepComponent } from './project-contributors-step.component';

interface SetupOverrides extends BaseSetupOverrides {
  contributors?: ContributorModel[];
  project?: typeof MOCK_PROJECT | null;
  currentUser?: typeof MOCK_USER | null;
  isProjectMetadataSaved?: boolean;
  addDialogCloseValue?: unknown;
  addUnregisteredDialogCloseValue?: unknown;
  dialogOpen?: CustomDialogServiceMockType['open'];
}

describe('ProjectContributorsStepComponent', () => {
  let component: ProjectContributorsStepComponent;
  let fixture: ComponentFixture<ProjectContributorsStepComponent>;
  let store: Store;
  let dialogMock: CustomDialogServiceMockType;
  let confirmationMock: CustomConfirmationServiceMockType;
  let toastMock: ToastServiceMockType;
  let routerMock: RouterMockType;

  function setup(overrides: SetupOverrides = {}) {
    const contributors = overrides.contributors ?? [MOCK_CONTRIBUTOR];
    const project = 'project' in overrides ? overrides.project! : MOCK_PROJECT;
    const currentUser = 'currentUser' in overrides ? overrides.currentUser! : MOCK_USER;
    const addDialogClose$ = of(overrides.addDialogCloseValue);
    const addUnregisteredDialogClose$ = of(overrides.addUnregisteredDialogCloseValue);

    const dialogOpen =
      overrides.dialogOpen ??
      vi.fn((dialogComponent: unknown) => {
        const isUnregistered = dialogComponent === AddUnregisteredContributorDialogComponent;
        return {
          onClose: isUnregistered ? addUnregisteredDialogClose$ : addDialogClose$,
        } as never;
      });

    dialogMock = CustomDialogServiceMock.create().withOpen(dialogOpen).build();
    confirmationMock = CustomConfirmationServiceMock.simple();
    toastMock = ToastServiceMock.simple();
    routerMock = RouterMockBuilder.create().build();

    const defaultSignals: SignalOverride[] = [
      { selector: ContributorsSelectors.getContributors, value: contributors },
      { selector: ContributorsSelectors.isContributorsLoading, value: false },
      { selector: ContributorsSelectors.isContributorsLoadingMore, value: false },
      { selector: ContributorsSelectors.getContributorsPageSize, value: 10 },
      { selector: ContributorsSelectors.getContributorsTotalCount, value: contributors.length },
      { selector: ContributorsSelectors.hasMoreContributors, value: false },
      { selector: ProjectsSelectors.getSelectedProject, value: project },
      { selector: UserSelectors.getCurrentUser, value: currentUser },
    ];

    TestBed.configureTestingModule({
      imports: [
        ProjectContributorsStepComponent,
        ...MockComponents(ContributorsTableComponent, InfoIconComponent, Step, StepItem, StepPanel),
      ],
      providers: [
        provideOSFCore(),
        MockProvider(CustomDialogService, dialogMock),
        MockProvider(CustomConfirmationService, confirmationMock),
        MockProvider(ToastService, toastMock),
        MockProvider(Router, routerMock),
        provideMockStore({
          signals: mergeSignalOverrides(defaultSignals, overrides.selectorOverrides),
        }),
      ],
    });

    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(ProjectContributorsStepComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('stepperActiveValue', AddToCollectionSteps.ProjectContributors);
    fixture.componentRef.setInput('targetStepValue', AddToCollectionSteps.ProjectContributors);
    fixture.componentRef.setInput('isDisabled', false);
    fixture.componentRef.setInput('isProjectMetadataSaved', overrides.isProjectMetadataSaved ?? true);
    fixture.detectChanges();
  }

  it('should create with required inputs', () => {
    setup();

    expect(component).toBeTruthy();
    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.ProjectContributors);
    expect(component.targetStepValue()).toBe(AddToCollectionSteps.ProjectContributors);
    expect(component.isDisabled()).toBe(false);
  });

  it('should clone store contributors when project metadata is saved', () => {
    const storeContributors = [MOCK_CONTRIBUTOR];
    setup({ contributors: storeContributors });

    expect(component.projectContributors()).toEqual(storeContributors);
    expect(component.projectContributors()).not.toBe(storeContributors);
  });

  it('should not clone contributors when project metadata is not saved', () => {
    setup({ isProjectMetadataSaved: false });

    expect(component.projectContributors()).toEqual([]);
  });

  it('should compute table params from selector values', () => {
    setup();

    expect(component.tableParams()).toEqual(
      expect.objectContaining({
        totalRecords: 1,
        rows: 10,
        paginator: false,
        scrollable: true,
        firstRowIndex: 0,
      })
    );
  });

  it('should detect contributor changes', () => {
    setup();

    expect(component.hasContributorsChanged()).toBe(false);

    component.projectContributors.set([{ ...MOCK_CONTRIBUTOR, fullName: 'Updated Name' }]);

    expect(component.hasContributorsChanged()).toBe(true);
  });

  it('should emit stepChange on handleEditStep', () => {
    setup();
    const stepChangeSpy = vi.spyOn(component.stepChange, 'emit');

    component.handleEditStep();

    expect(stepChangeSpy).toHaveBeenCalledWith(AddToCollectionSteps.ProjectContributors);
  });

  it('should emit contributorsSaved when contributors are unchanged', () => {
    setup();
    (store.dispatch as Mock).mockClear();
    const contributorsSavedSpy = vi.spyOn(component.contributorsSaved, 'emit');

    component.handleSaveContributors();

    expect(contributorsSavedSpy).toHaveBeenCalled();
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(BulkUpdateContributors));
  });

  it('should bulk update changed contributors and emit contributorsSaved', () => {
    setup();
    (store.dispatch as Mock).mockClear();
    const contributorsSavedSpy = vi.spyOn(component.contributorsSaved, 'emit');
    const updated = [{ ...MOCK_CONTRIBUTOR, fullName: 'Updated Name' }];

    component.projectContributors.set(updated);
    component.handleSaveContributors();

    expect(store.dispatch).toHaveBeenCalledWith(
      new BulkUpdateContributors(MOCK_PROJECT.id, ResourceType.Project, updated)
    );
    expect(toastMock.showSuccess).toHaveBeenCalledWith(
      'project.contributors.toastMessages.multipleUpdateSuccessMessage'
    );
    expect(contributorsSavedSpy).toHaveBeenCalled();
  });

  it('should reset local contributors when change has no updatable items', () => {
    setup({ contributors: [MOCK_CONTRIBUTOR, MOCK_CONTRIBUTOR_WITHOUT_HISTORY] });
    (store.dispatch as Mock).mockClear();
    const contributorsSavedSpy = vi.spyOn(component.contributorsSaved, 'emit');

    component.projectContributors.set([MOCK_CONTRIBUTOR]);
    component.handleSaveContributors();

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(BulkUpdateContributors));
    expect(component.projectContributors()).toEqual([MOCK_CONTRIBUTOR, MOCK_CONTRIBUTOR_WITHOUT_HISTORY]);
    expect(contributorsSavedSpy).toHaveBeenCalled();
  });

  it('should dispatch LoadMoreContributors', () => {
    setup();
    (store.dispatch as Mock).mockClear();

    component.loadMoreContributors();

    expect(store.dispatch).toHaveBeenCalledWith(new LoadMoreContributors(MOCK_PROJECT.id, ResourceType.Project));
  });

  it('should open add contributor dialog', () => {
    setup();

    component.openAddContributorDialog();

    expect(dialogMock.open).toHaveBeenCalledWith(AddContributorDialogComponent, {
      header: 'project.contributors.addDialog.addRegisteredContributor',
      width: '448px',
    });
  });

  it('should ignore empty add contributor dialog result', () => {
    setup({ addDialogCloseValue: null });
    (store.dispatch as Mock).mockClear();

    component.openAddContributorDialog();

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(BulkAddContributors));
  });

  it('should bulk add contributors when add dialog returns registered type', () => {
    setup({
      addDialogCloseValue: { type: AddContributorType.Registered, data: [MOCK_CONTRIBUTOR_ADD] },
    });
    (store.dispatch as Mock).mockClear();

    component.openAddContributorDialog();

    expect(store.dispatch).toHaveBeenCalledWith(
      new BulkAddContributors(MOCK_PROJECT.id, ResourceType.Project, [MOCK_CONTRIBUTOR_ADD])
    );
    expect(toastMock.showSuccess).toHaveBeenCalledWith('project.contributors.toastMessages.multipleAddSuccessMessage');
  });

  it('should add unregistered contributor when add dialog requests unregistered flow', () => {
    setup({
      addDialogCloseValue: { type: AddContributorType.Unregistered, data: [MOCK_CONTRIBUTOR_ADD] },
      addUnregisteredDialogCloseValue: {
        type: AddContributorType.Unregistered,
        data: [{ ...MOCK_CONTRIBUTOR_ADD, fullName: 'Jane Doe' }],
      },
    });
    (store.dispatch as Mock).mockClear();

    component.openAddContributorDialog();

    expect(dialogMock.open).toHaveBeenCalledWith(AddUnregisteredContributorDialogComponent, {
      header: 'project.contributors.addDialog.addUnregisteredContributor',
      width: '448px',
    });
    expect(store.dispatch).toHaveBeenCalledWith(
      new BulkAddContributors(MOCK_PROJECT.id, ResourceType.Project, [
        { ...MOCK_CONTRIBUTOR_ADD, fullName: 'Jane Doe' },
      ])
    );
    expect(toastMock.showSuccess).toHaveBeenCalledWith('project.contributors.toastMessages.addSuccessMessage', {
      name: 'Jane Doe',
    });
  });

  it('should reopen registered dialog when unregistered dialog returns registered type', () => {
    let registeredOpenCount = 0;

    setup({
      dialogOpen: vi.fn((dialogComponent: unknown) => {
        if (dialogComponent === AddUnregisteredContributorDialogComponent) {
          return {
            onClose: of({ type: AddContributorType.Registered, data: [MOCK_CONTRIBUTOR_ADD] }),
          } as never;
        }

        registeredOpenCount += 1;
        if (registeredOpenCount === 1) {
          return {
            onClose: of({ type: AddContributorType.Unregistered, data: [MOCK_CONTRIBUTOR_ADD] }),
          } as never;
        }

        return { onClose: of(null) } as never;
      }),
    });

    component.openAddContributorDialog();

    expect(registeredOpenCount).toBe(2);
  });

  it('should delete contributor on confirm', () => {
    setup();
    (store.dispatch as Mock).mockClear();

    component.handleRemoveContributor(MOCK_CONTRIBUTOR);

    expect(confirmationMock.confirmDelete).toHaveBeenCalledWith({
      headerKey: 'project.contributors.removeDialog.title',
      messageKey: 'project.contributors.removeDialog.message',
      messageParams: { name: MOCK_CONTRIBUTOR.fullName },
      acceptLabelKey: 'common.buttons.remove',
      onConfirm: expect.any(Function),
    });

    confirmationMock.confirmDelete.mock.calls[0][0].onConfirm();

    expect(store.dispatch).toHaveBeenCalledWith(
      new DeleteContributor(MOCK_PROJECT.id, ResourceType.Project, MOCK_CONTRIBUTOR.userId, false)
    );
    expect(toastMock.showSuccess).toHaveBeenCalledWith('project.contributors.removeDialog.successMessage', {
      name: MOCK_CONTRIBUTOR.fullName,
    });
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('should navigate home when deleting self', () => {
    const selfContributor = { ...MOCK_CONTRIBUTOR, userId: MOCK_USER.id };
    setup({
      contributors: [selfContributor],
      currentUser: MOCK_USER,
    });
    (store.dispatch as Mock).mockClear();

    component.handleRemoveContributor(selfContributor);
    confirmationMock.confirmDelete.mock.calls[0][0].onConfirm();

    expect(store.dispatch).toHaveBeenCalledWith(
      new DeleteContributor(MOCK_PROJECT.id, ResourceType.Project, MOCK_USER.id, true)
    );
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });

  it('should accept isDisabled input', () => {
    setup();

    fixture.componentRef.setInput('isDisabled', true);

    expect(component.isDisabled()).toBe(true);
  });
});
