import { Store } from '@ngxs/store';

import { MockComponent, MockProvider } from 'ng-mocks';

import { of } from 'rxjs';

import { Mock } from 'vitest';

import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';

import { SchemaActionTrigger } from '@osf/features/registries/enums';
import {
  ClearState,
  DeleteSchemaResponse,
  HandleSchemaResponse,
  RegistriesSelectors,
} from '@osf/features/registries/store';
import { RegistrationBlocksDataComponent } from '@osf/shared/components/registration-blocks-data/registration-blocks-data.component';
import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';
import { SchemaResponse } from '@osf/shared/models/registration/schema-response.model';
import { CustomConfirmationService } from '@osf/shared/services/custom-confirmation.service';
import { CustomDialogService } from '@osf/shared/services/custom-dialog.service';
import { ToastService } from '@osf/shared/services/toast.service';

import { MOCK_PAGES_SCHEMA } from '@testing/mocks/registries.mock';
import { createMockSchemaResponse } from '@testing/mocks/schema-response.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';
import {
  CustomConfirmationServiceMock,
  CustomConfirmationServiceMockType,
} from '@testing/providers/custom-confirmation-provider.mock';
import {
  CustomDialogServiceMock,
  CustomDialogServiceMockBuilder,
  CustomDialogServiceMockType,
} from '@testing/providers/custom-dialog-provider.mock';
import { ActivatedRouteMockBuilder } from '@testing/providers/route-provider.mock';
import { RouterMockBuilder, RouterMockType } from '@testing/providers/router-provider.mock';
import {
  BaseSetupOverrides,
  mergeSignalOverrides,
  provideMockStore,
  SignalOverride,
} from '@testing/providers/store-provider.mock';
import { ToastServiceMock, ToastServiceMockType } from '@testing/providers/toast-provider.mock';

import {
  REVISION_APPROVAL_STATUS_BY_STATE,
  REVISION_REJECTED_STATUS,
} from '../../constants/revision-approval-status.const';

import { JustificationReviewComponent } from './justification-review.component';

const DEFAULT_SCHEMA_RESPONSE: SchemaResponse = {
  ...createMockSchemaResponse('rev-1', RevisionReviewStates.Unapproved),
  registrationId: 'reg-1',
  updatedResponseKeys: ['field1'],
  isPendingCurrentUserApproval: true,
};

interface SetupOverrides extends BaseSetupOverrides {
  schemaResponse?: SchemaResponse | null;
}

function setup(overrides: SetupOverrides = {}) {
  const mockActivatedRoute = ActivatedRouteMockBuilder.create()
    .withParams(overrides.routeParams ?? { id: 'rev-1' })
    .build();
  const mockRouter: RouterMockType = RouterMockBuilder.create().withUrl('/x').build();
  const mockCustomDialogService: CustomDialogServiceMockType = CustomDialogServiceMockBuilder.create()
    .withDefaultOpen()
    .build();
  const toastService: ToastServiceMockType = ToastServiceMock.simple();
  const customConfirmationService: CustomConfirmationServiceMockType = CustomConfirmationServiceMock.simple();

  const defaultSignals: SignalOverride[] = [
    { selector: RegistriesSelectors.getPagesSchema, value: MOCK_PAGES_SCHEMA },
    {
      selector: RegistriesSelectors.getSchemaResponse,
      value: overrides.schemaResponse === undefined ? DEFAULT_SCHEMA_RESPONSE : overrides.schemaResponse,
    },
    { selector: RegistriesSelectors.getSchemaResponseRevisionData, value: {} },
    { selector: RegistriesSelectors.getUpdatedFields, value: {} },
    { selector: RegistriesSelectors.getSchemaResponseLoading, value: false },
  ];

  TestBed.configureTestingModule({
    imports: [JustificationReviewComponent, MockComponent(RegistrationBlocksDataComponent)],
    providers: [
      provideOSFCore(),
      MockProvider(ActivatedRoute, mockActivatedRoute),
      MockProvider(Router, mockRouter),
      MockProvider(ToastService, toastService),
      MockProvider(CustomConfirmationService, customConfirmationService),
      MockProvider(CustomDialogService, mockCustomDialogService),
      provideMockStore({
        signals: mergeSignalOverrides(defaultSignals, overrides.selectorOverrides),
      }),
    ],
  });

  const store = TestBed.inject(Store);
  const fixture = TestBed.createComponent(JustificationReviewComponent);
  fixture.detectChanges();

  return {
    fixture,
    component: fixture.componentInstance,
    store,
    mockRouter,
    mockCustomDialogService,
    customConfirmationService,
    toastService,
  };
}

describe('JustificationReviewComponent', () => {
  it('should compute changes from pages and updated fields', () => {
    const { component } = setup();
    expect(component.changes()).toEqual(['Field 1']);
  });

  it('should allow approval when unapproved and pending current user approval', () => {
    const { component } = setup();

    expect(component.canApprove()).toBe(true);
    expect(component.approvalStatus()).toBeNull();
  });

  it('should not allow approval when unapproved and not pending current user approval', () => {
    const { component } = setup({
      schemaResponse: { ...DEFAULT_SCHEMA_RESPONSE, isPendingCurrentUserApproval: false },
    });

    expect(component.canApprove()).toBe(false);
    expect(component.approvalStatus()).toEqual(REVISION_APPROVAL_STATUS_BY_STATE[RevisionReviewStates.Unapproved]);
  });

  it('should show pending moderation status', () => {
    const { component } = setup({
      schemaResponse: {
        ...DEFAULT_SCHEMA_RESPONSE,
        reviewsState: RevisionReviewStates.RevisionPendingModeration,
        isPendingCurrentUserApproval: false,
      },
    });

    expect(component.canApprove()).toBe(false);
    expect(component.approvalStatus()).toEqual(
      REVISION_APPROVAL_STATUS_BY_STATE[RevisionReviewStates.RevisionPendingModeration]
    );
  });

  it('should show approved status', () => {
    const { component } = setup({
      schemaResponse: {
        ...DEFAULT_SCHEMA_RESPONSE,
        reviewsState: RevisionReviewStates.Approved,
        isPendingCurrentUserApproval: false,
      },
    });

    expect(component.canApprove()).toBe(false);
    expect(component.approvalStatus()).toEqual(REVISION_APPROVAL_STATUS_BY_STATE[RevisionReviewStates.Approved]);
  });

  it('should show rejected status for in-progress response with dateSubmitted', () => {
    const { component } = setup({
      schemaResponse: {
        ...DEFAULT_SCHEMA_RESPONSE,
        reviewsState: RevisionReviewStates.RevisionInProgress,
        isPendingCurrentUserApproval: false,
        dateSubmitted: '2023-01-02T00:00:00Z',
      },
    });

    expect(component.inProgress()).toBe(true);
    expect(component.approvalStatus()).toEqual(REVISION_REJECTED_STATUS);
  });

  it('should not show rejected status for in-progress response without dateSubmitted', () => {
    const { component } = setup({
      schemaResponse: {
        ...DEFAULT_SCHEMA_RESPONSE,
        reviewsState: RevisionReviewStates.RevisionInProgress,
        isPendingCurrentUserApproval: false,
        dateSubmitted: null,
      },
    });

    expect(component.inProgress()).toBe(true);
    expect(component.approvalStatus()).toBeNull();
  });

  it('should navigate back to previous step', () => {
    const { component, mockRouter } = setup();

    component.goBack();

    expect(mockRouter.navigate).toHaveBeenCalled();
  });

  it('should dispatch handleSchemaResponse on submit', () => {
    const { component, store, toastService } = setup();
    (store.dispatch as Mock).mockClear();

    component.submit();

    expect(store.dispatch).toHaveBeenCalledWith(new HandleSchemaResponse('rev-1', SchemaActionTrigger.Submit));
    expect(toastService.showSuccess).toHaveBeenCalledWith('registries.justification.successSubmit');
  });

  it('should dispatch handleSchemaResponse on acceptChanges', () => {
    const { component, store, toastService, mockRouter } = setup();
    (store.dispatch as Mock).mockClear();

    component.acceptChanges();

    expect(store.dispatch).toHaveBeenCalledWith(new HandleSchemaResponse('rev-1', SchemaActionTrigger.Approve));
    expect(toastService.showSuccess).toHaveBeenCalledWith('registries.justification.successAccept');
    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/reg-1/overview');
  });

  it('should show decision recorded toast when continueEditing confirmed', () => {
    const { component, mockCustomDialogService, toastService } = setup();
    mockCustomDialogService.open.mockReturnValue(CustomDialogServiceMock.dialogRefWithClose(of(true)));

    component.continueEditing();

    expect(mockCustomDialogService.open).toHaveBeenCalled();
    expect(toastService.showSuccess).toHaveBeenCalledWith('registries.justification.decisionRecorded');
  });

  it('should dispatch deleteSchemaResponse and clearState after confirmation', () => {
    const { component, store, toastService, mockRouter, customConfirmationService } = setup();
    (store.dispatch as Mock).mockClear();

    component.deleteDraftUpdate();

    expect(customConfirmationService.confirmDelete).toHaveBeenCalled();
    const call = customConfirmationService.confirmDelete.mock.calls[0][0];
    call.onConfirm();

    expect(store.dispatch).toHaveBeenCalledWith(new DeleteSchemaResponse('rev-1'));
    expect(toastService.showSuccess).toHaveBeenCalledWith('registries.justification.successDeleteDraft');
    expect(store.dispatch).toHaveBeenCalledWith(new ClearState());
    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/reg-1/overview');
  });
});
