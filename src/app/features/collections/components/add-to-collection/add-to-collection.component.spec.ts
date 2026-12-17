import { Store } from '@ngxs/store';

import { MockComponents, MockProvider } from 'ng-mocks';

import { of, throwError } from 'rxjs';

import { Mock } from 'vitest';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { UserSelectors } from '@osf/core/store/user';
import { CedarRecordDataBinding } from '@osf/features/metadata/models';
import {
  CreateCedarMetadataRecord,
  GetCedarMetadataRecords,
  MetadataSelectors,
  UpdateCedarMetadataRecord,
} from '@osf/features/metadata/store';
import { LoadingSpinnerComponent } from '@osf/shared/components/loading-spinner/loading-spinner.component';
import { CollectionSubmissionReviewState } from '@osf/shared/enums/collection-submission-review-state.enum';
import { ResourceType } from '@osf/shared/enums/resource-type.enum';
import { BrandService } from '@osf/shared/services/brand.service';
import { CustomDialogService } from '@osf/shared/services/custom-dialog.service';
import { HeaderStyleService } from '@osf/shared/services/header-style.service';
import { LoaderService } from '@osf/shared/services/loader.service';
import { ToastService } from '@osf/shared/services/toast.service';
import { CollectionsSelectors, GetCollectionProvider } from '@osf/shared/stores/collections';
import { ClearProjects, ProjectsSelectors, SetSelectedProject } from '@osf/shared/stores/projects';

import { MOCK_CEDAR_METADATA_RECORD } from '@testing/mocks/cedar-metadata-domain.mock';
import { MOCK_COLLECTION_SUBMISSION_2 } from '@testing/mocks/collections-submissions.mock';
import { MOCK_USER } from '@testing/mocks/data.mock';
import { MOCK_PROJECT } from '@testing/mocks/project.mock';
import { MOCK_PROVIDER } from '@testing/mocks/provider.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import { BrandServiceMock, BrandServiceMockType } from '@testing/providers/brand-service.mock';
import {
  CustomDialogServiceMockBuilder,
  CustomDialogServiceMockType,
} from '@testing/providers/custom-dialog-provider.mock';
import { HeaderStyleServiceMock, HeaderStyleServiceMockType } from '@testing/providers/header-style-service.mock';
import { LoaderServiceMock } from '@testing/providers/loader-service.mock';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import {
  BaseSetupOverrides,
  mergeSignalOverrides,
  provideMockStore,
  SignalOverride,
} from '@testing/providers/store-provider.mock';
import { ToastServiceMock, ToastServiceMockType } from '@testing/providers/toast-provider.mock';

import { AddToCollectionSteps } from '../../enums';
import {
  AddToCollectionSelectors,
  ClearAddToCollectionState,
  GetCurrentCollectionSubmission,
  RemoveCollectionSubmission,
} from '../../store/add-to-collection';

import { AddToCollectionConfirmationDialogComponent } from './add-to-collection-confirmation-dialog/add-to-collection-confirmation-dialog.component';
import { CollectionMetadataStepComponent } from './collection-metadata-step/collection-metadata-step.component';
import { ProjectContributorsStepComponent } from './project-contributors-step/project-contributors-step.component';
import { ProjectMetadataStepComponent } from './project-metadata-step/project-metadata-step.component';
import { RemoveFromCollectionDialogComponent } from './remove-from-collection-dialog/remove-from-collection-dialog.component';
import { SelectProjectStepComponent } from './select-project-step/select-project-step.component';
import { AddToCollectionComponent } from './add-to-collection.component';

const PROVIDER_ID = 'provider-1';
const PROJECT_ID = MOCK_PROJECT.id;
const MOCK_TEMPLATE = { id: MOCK_CEDAR_METADATA_RECORD.templateId };
const MOCK_CEDAR_DATA: CedarRecordDataBinding = {
  data: {} as CedarRecordDataBinding['data'],
  id: MOCK_TEMPLATE.id,
  isPublished: false,
};

const DEFAULT_SIGNALS: SignalOverride[] = [
  { selector: CollectionsSelectors.getCollectionProviderLoading, value: false },
  { selector: CollectionsSelectors.getCollectionProvider, value: MOCK_PROVIDER },
  { selector: CollectionsSelectors.getRequiredMetadataTemplate, value: null },
  { selector: ProjectsSelectors.getSelectedProject, value: MOCK_PROJECT },
  { selector: UserSelectors.getCurrentUser, value: MOCK_USER },
  { selector: UserSelectors.getActiveFlags, value: [] },
  { selector: UserSelectors.isProjectReadOnly, value: false },
  { selector: MetadataSelectors.getCedarRecords, value: [] },
  { selector: AddToCollectionSelectors.getCurrentCollectionSubmission, value: null },
];

interface SetupOverrides extends BaseSetupOverrides {
  routeParams?: Record<string, string>;
}

describe('AddToCollectionComponent', () => {
  let component: AddToCollectionComponent;
  let fixture: ComponentFixture<AddToCollectionComponent>;
  let store: Store;
  let mockRouter: RouterMockType;
  let dialogService: CustomDialogServiceMockType;
  let mockToastService: ToastServiceMockType;
  let mockLoaderService: LoaderServiceMock;
  let mockBrandService: BrandServiceMockType;
  let mockHeaderStyleService: HeaderStyleServiceMockType;

  function setup(overrides: SetupOverrides = {}) {
    const routeParams = 'routeParams' in overrides ? overrides.routeParams! : { providerId: PROVIDER_ID };

    mockRouter = RouterMockBuilder.create().build();
    const mockActivatedRoute = ActivatedRouteMockBuilder.create().withParams(routeParams).build();
    const dialogServiceMock = CustomDialogServiceMockBuilder.create().withDefaultOpen().build();
    mockToastService = ToastServiceMock.simple();
    mockLoaderService = new LoaderServiceMock();
    mockBrandService = BrandServiceMock.simple();
    mockHeaderStyleService = HeaderStyleServiceMock.simple();

    TestBed.configureTestingModule({
      imports: [
        AddToCollectionComponent,
        ...MockComponents(
          LoadingSpinnerComponent,
          SelectProjectStepComponent,
          ProjectMetadataStepComponent,
          ProjectContributorsStepComponent,
          CollectionMetadataStepComponent
        ),
      ],
      providers: [
        provideOSFCore(),
        MockProvider(ActivatedRoute, mockActivatedRoute),
        MockProvider(Router, mockRouter),
        MockProvider(CustomDialogService, dialogServiceMock),
        MockProvider(ToastService, mockToastService),
        MockProvider(LoaderService, mockLoaderService),
        MockProvider(BrandService, mockBrandService),
        MockProvider(HeaderStyleService, mockHeaderStyleService),
        provideMockStore({
          signals: mergeSignalOverrides(DEFAULT_SIGNALS, overrides.selectorOverrides),
        }),
      ],
    });

    store = TestBed.inject(Store);
    dialogService = TestBed.inject(CustomDialogService) as unknown as CustomDialogServiceMockType;
    fixture = TestBed.createComponent(AddToCollectionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('should create and initialize default step state', () => {
    setup();

    expect(component).toBeTruthy();
    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.SelectProject);
    expect(component.projectMetadataSaved()).toBe(false);
    expect(component.projectContributorsSaved()).toBe(false);
    expect(component.collectionMetadataSaved()).toBe(false);
    expect(component.allowNavigation()).toBe(false);
    expect(component.collectionProvider()).toEqual(MOCK_PROVIDER);
  });

  it('should navigate to /not-found when providerId is absent from route', () => {
    setup({ routeParams: {} });

    expect(mockRouter.navigate).toHaveBeenCalledWith(['/not-found']);
  });

  it('should dispatch GetCollectionProvider when providerId is present', () => {
    setup();

    expect(store.dispatch).toHaveBeenCalledWith(new GetCollectionProvider(PROVIDER_ID));
  });

  it('should apply branding when collection provider has brand', () => {
    setup();

    expect(mockBrandService.applyBranding).toHaveBeenCalledWith(MOCK_PROVIDER.brand);
    expect(mockHeaderStyleService.applyHeaderStyles).toHaveBeenCalledWith(MOCK_PROVIDER.brand.secondaryColor, '');
  });

  it('should enter edit mode effects when project id is in route', () => {
    setup({ routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID } });

    expect(component.isEditMode()).toBe(true);
    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.ProjectMetadata);
    expect(store.dispatch).toHaveBeenCalledWith(
      new GetCurrentCollectionSubmission(MOCK_PROVIDER.primaryCollection.id, PROJECT_ID)
    );
    expect(store.dispatch).toHaveBeenCalledWith(new GetCedarMetadataRecords(PROJECT_ID, ResourceType.Project));
  });

  it('should set selected project from current submission when store project is missing', () => {
    setup({
      selectorOverrides: [
        { selector: ProjectsSelectors.getSelectedProject, value: null },
        {
          selector: AddToCollectionSelectors.getCurrentCollectionSubmission,
          value: {
            submission: MOCK_COLLECTION_SUBMISSION_2,
            project: MOCK_PROJECT,
          },
        },
      ],
    });

    expect(store.dispatch).toHaveBeenCalledWith(new SetSelectedProject(MOCK_PROJECT));
  });

  it('should clear state and reset branding on destroy', () => {
    setup();
    (store.dispatch as Mock).mockClear();

    fixture.destroy();

    expect(store.dispatch).toHaveBeenCalledWith(new ClearAddToCollectionState());
    expect(store.dispatch).toHaveBeenCalledWith(new ClearProjects());
    expect(mockHeaderStyleService.resetToDefaults).toHaveBeenCalled();
    expect(mockBrandService.resetBranding).toHaveBeenCalled();
  });

  it('should reset saved flags on project selection', () => {
    setup();
    component.projectMetadataSaved.set(true);
    component.projectContributorsSaved.set(true);
    component.allowNavigation.set(true);

    component.handleProjectSelected();

    expect(component.projectContributorsSaved()).toBe(false);
    expect(component.projectMetadataSaved()).toBe(false);
    expect(component.allowNavigation()).toBe(false);
  });

  it('should handle step change', () => {
    setup();

    component.handleChangeStep(AddToCollectionSteps.ProjectMetadata);

    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.ProjectMetadata);
  });

  it('should handle project metadata saved', () => {
    setup();

    component.handleProjectMetadataSaved();

    expect(component.projectMetadataSaved()).toBe(true);
  });

  it('should handle contributors saved', () => {
    setup();

    component.handleContributorsSaved();

    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.CollectionMetadata);
    expect(component.projectContributorsSaved()).toBe(true);
  });

  it('should handle cedar data saved', () => {
    setup();

    component.handleCedarDataSaved(MOCK_CEDAR_DATA);

    expect(component.pendingCedarData()).toEqual(MOCK_CEDAR_DATA);
    expect(component.collectionMetadataSaved()).toBe(true);
    expect(component.stepperActiveValue()).toBe(AddToCollectionSteps.Complete);
  });

  it('should compute step disabled flags from saved progress', () => {
    setup({
      selectorOverrides: [{ selector: ProjectsSelectors.getSelectedProject, value: null }],
    });

    expect(component.isProjectMetadataDisabled()).toBe(true);
    expect(component.isProjectContributorsDisabled()).toBe(true);
    expect(component.isCollectionMetadataDisabled()).toBe(true);
  });

  it('should enable later steps as progress is saved', () => {
    setup();

    expect(component.isProjectMetadataDisabled()).toBe(false);
    expect(component.isProjectContributorsDisabled()).toBe(true);

    component.projectMetadataSaved.set(true);
    expect(component.isProjectContributorsDisabled()).toBe(false);
    expect(component.isCollectionMetadataDisabled()).toBe(true);

    component.projectContributorsSaved.set(true);
    expect(component.isCollectionMetadataDisabled()).toBe(false);
  });

  it('should resolve existing cedar record by required template id', () => {
    setup({
      selectorOverrides: [
        { selector: CollectionsSelectors.getRequiredMetadataTemplate, value: MOCK_TEMPLATE },
        { selector: MetadataSelectors.getCedarRecords, value: [MOCK_CEDAR_METADATA_RECORD] },
      ],
    });

    expect(component.existingCedarRecord()).toEqual(MOCK_CEDAR_METADATA_RECORD);
  });

  it('should show remove button in edit mode with accepted submission', () => {
    setup({
      routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID },
      selectorOverrides: [
        {
          selector: AddToCollectionSelectors.getCurrentCollectionSubmission,
          value: {
            submission: {
              ...MOCK_COLLECTION_SUBMISSION_2,
              reviewsState: CollectionSubmissionReviewState.Accepted,
            },
            project: MOCK_PROJECT,
          },
        },
      ],
    });

    expect(component.showRemoveButton()).toBe(true);
  });

  it('should return true from canDeactivate when allowNavigation is true', () => {
    setup();
    component.allowNavigation.set(true);

    expect(component.canDeactivate()).toBe(true);
  });

  it('should return false from canDeactivate when there are unsaved changes', () => {
    setup();
    component.projectMetadataSaved.set(true);

    expect(component.canDeactivate()).toBe(false);
  });

  it('should return true from canDeactivate when no unsaved changes', () => {
    setup({
      selectorOverrides: [{ selector: ProjectsSelectors.getSelectedProject, value: null }],
    });

    expect(component.canDeactivate()).toBe(true);
  });

  it('should prevent page unload when there are unsaved changes', () => {
    setup();
    component.projectMetadataSaved.set(true);
    const mockEvent = { preventDefault: vi.fn() } as unknown as BeforeUnloadEvent;

    const result = component.onBeforeUnload(mockEvent);

    expect(mockEvent.preventDefault).toHaveBeenCalled();
    expect(result).toBe(false);
  });

  it('should allow page unload when allowNavigation is true', () => {
    setup();
    component.allowNavigation.set(true);
    const mockEvent = { preventDefault: vi.fn() } as unknown as BeforeUnloadEvent;

    const result = component.onBeforeUnload(mockEvent);

    expect(mockEvent.preventDefault).not.toHaveBeenCalled();
    expect(result).toBeUndefined();
  });

  it('should open confirmation dialog in new submission mode', () => {
    setup();

    component.handleAddToCollection();

    expect(dialogService.open).toHaveBeenCalledWith(
      AddToCollectionConfirmationDialogComponent,
      expect.objectContaining({
        header: 'collections.addToCollection.confirmationDialogHeader',
        data: expect.objectContaining({
          payload: {
            collectionId: MOCK_PROVIDER.primaryCollection.id,
            projectId: PROJECT_ID,
            userId: MOCK_USER.id,
          },
          project: MOCK_PROJECT,
          existingCedarRecord: null,
        }),
      })
    );
  });

  it('should navigate after confirmation dialog confirms in new submission mode', () => {
    setup();
    dialogService.open = vi.fn().mockReturnValue({ onClose: of(true) });
    mockRouter.navigate.mockClear();

    component.handleAddToCollection();

    expect(component.allowNavigation()).toBe(true);
    expect(mockRouter.navigate).toHaveBeenCalledWith([PROJECT_ID, 'overview']);
  });

  it('should navigate on success in edit mode without cedar data', () => {
    setup({ routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID } });
    (store.dispatch as Mock).mockClear();
    mockRouter.navigate.mockClear();

    component.handleAddToCollection();

    expect(mockLoaderService.show).toHaveBeenCalled();
    expect(mockLoaderService.hide).toHaveBeenCalled();
    expect(mockToastService.showSuccess).toHaveBeenCalledWith(
      'collections.addToCollection.confirmationDialogToastMessage'
    );
    expect(component.allowNavigation()).toBe(true);
    expect(mockRouter.navigate).toHaveBeenCalledWith([PROJECT_ID, 'overview']);
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(CreateCedarMetadataRecord));
    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(UpdateCedarMetadataRecord));
  });

  it('should create cedar record in edit mode when none exists', () => {
    setup({
      routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID },
      selectorOverrides: [{ selector: CollectionsSelectors.getRequiredMetadataTemplate, value: MOCK_TEMPLATE }],
    });
    component.handleCedarDataSaved(MOCK_CEDAR_DATA);
    (store.dispatch as Mock).mockClear();
    mockRouter.navigate.mockClear();

    component.handleAddToCollection();

    expect(store.dispatch).toHaveBeenCalledWith(
      new CreateCedarMetadataRecord(MOCK_CEDAR_DATA, PROJECT_ID, ResourceType.Project)
    );
    expect(mockToastService.showSuccess).toHaveBeenCalledWith(
      'collections.addToCollection.confirmationDialogToastMessage'
    );
    expect(mockRouter.navigate).toHaveBeenCalledWith([PROJECT_ID, 'overview']);
  });

  it('should update cedar record in edit mode when one exists', () => {
    setup({
      routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID },
      selectorOverrides: [
        { selector: CollectionsSelectors.getRequiredMetadataTemplate, value: MOCK_TEMPLATE },
        { selector: MetadataSelectors.getCedarRecords, value: [MOCK_CEDAR_METADATA_RECORD] },
      ],
    });
    component.handleCedarDataSaved(MOCK_CEDAR_DATA);
    (store.dispatch as Mock).mockClear();

    component.handleAddToCollection();

    expect(store.dispatch).toHaveBeenCalledWith(
      new UpdateCedarMetadataRecord(MOCK_CEDAR_DATA, MOCK_CEDAR_METADATA_RECORD.id, PROJECT_ID, ResourceType.Project)
    );
  });

  it('should show error toast when saving cedar record fails in edit mode', () => {
    setup({
      routeParams: { id: PROJECT_ID, providerId: PROVIDER_ID },
      selectorOverrides: [{ selector: CollectionsSelectors.getRequiredMetadataTemplate, value: MOCK_TEMPLATE }],
    });
    component.handleCedarDataSaved(MOCK_CEDAR_DATA);
    (store.dispatch as Mock).mockImplementation((action: unknown) => {
      if (action instanceof CreateCedarMetadataRecord) {
        return throwError(() => new Error('fail'));
      }
      return of(true);
    });

    component.handleAddToCollection();

    expect(mockToastService.showError).toHaveBeenCalledWith('collections.addToCollection.updateError');
  });

  it('should not open remove dialog when selected project is missing', () => {
    setup({
      selectorOverrides: [{ selector: ProjectsSelectors.getSelectedProject, value: null }],
    });
    (dialogService.open as Mock).mockClear();

    component.handleRemoveFromCollection();

    expect(dialogService.open).not.toHaveBeenCalled();
  });

  it('should not open remove dialog when collection id is missing', () => {
    setup({
      selectorOverrides: [
        {
          selector: CollectionsSelectors.getCollectionProvider,
          value: { ...MOCK_PROVIDER, primaryCollection: null },
        },
      ],
    });
    (dialogService.open as Mock).mockClear();

    component.handleRemoveFromCollection();

    expect(dialogService.open).not.toHaveBeenCalled();
  });

  it('should not delete when remove dialog is cancelled', () => {
    setup();
    dialogService.open = vi.fn().mockReturnValue({ onClose: of({ confirmed: false }) });
    (store.dispatch as Mock).mockClear();

    component.handleRemoveFromCollection();

    expect(store.dispatch).not.toHaveBeenCalledWith(expect.any(RemoveCollectionSubmission));
  });

  it('should dispatch deleteCollectionSubmission and navigate on successful removal', () => {
    setup();
    dialogService.open = vi.fn().mockReturnValue({
      onClose: of({ confirmed: true, comment: 'reason' }),
    });
    (store.dispatch as Mock).mockClear();
    mockRouter.navigate.mockClear();

    component.handleRemoveFromCollection();

    expect(dialogService.open).toHaveBeenCalledWith(
      RemoveFromCollectionDialogComponent,
      expect.objectContaining({
        header: 'collections.removeDialog.header',
        data: { projectTitle: MOCK_PROJECT.title },
      })
    );
    expect(store.dispatch).toHaveBeenCalledWith(
      new RemoveCollectionSubmission({
        projectId: PROJECT_ID,
        collectionId: MOCK_PROVIDER.primaryCollection.id,
        comment: 'reason',
      })
    );
    expect(mockLoaderService.show).toHaveBeenCalled();
    expect(mockToastService.showSuccess).toHaveBeenCalledWith('collections.removeDialog.success');
    expect(mockLoaderService.hide).toHaveBeenCalled();
    expect(component.allowNavigation()).toBe(true);
    expect(mockRouter.navigate).toHaveBeenCalledWith([PROJECT_ID, 'overview']);
  });

  it('should disable the add to collection button if isProjectReadOnly', () => {
    setup({ selectorOverrides: [{ selector: UserSelectors.isProjectReadOnly, value: true }] });

    expect(component.disabledAddButtonTooltip()).toBe('common.errorMessages.actionUnavailable');
  });
});
