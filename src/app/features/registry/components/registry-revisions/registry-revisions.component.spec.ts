import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RegistrationReviewStates } from '@osf/shared/enums/registration-review-states.enum';
import { RevisionReviewStates } from '@osf/shared/enums/revision-review-states.enum';
import { SchemaResponse } from '@osf/shared/models/registration/schema-response.model';

import { MOCK_REGISTRATION_OVERVIEW_MODEL } from '@testing/mocks/registration-overview-model.mock';
import { createMockSchemaResponse } from '@testing/mocks/schema-response.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';

import { RegistryRevisionsComponent } from './registry-revisions.component';

const MOCK_REGISTRY = MOCK_REGISTRATION_OVERVIEW_MODEL;
const MOCK_RESPONSES = [
  createMockSchemaResponse('response-1', RevisionReviewStates.Approved, false),
  createMockSchemaResponse('response-2', RevisionReviewStates.Approved, true),
];

function setup(schemaResponses: SchemaResponse[] = MOCK_RESPONSES) {
  TestBed.configureTestingModule({
    imports: [RegistryRevisionsComponent],
    providers: [provideOSFCore(), provideRouter([])],
  });

  const fixture = TestBed.createComponent(RegistryRevisionsComponent);
  fixture.componentRef.setInput('registry', MOCK_REGISTRY);
  fixture.componentRef.setInput('schemaResponses', schemaResponses);
  fixture.componentRef.setInput('selectedRevisionIndex', 0);
  fixture.detectChanges();

  return { fixture, component: fixture.componentInstance };
}

describe('RegistryRevisionsComponent', () => {
  it('should create with default values', () => {
    const { component } = setup();

    expect(component).toBeTruthy();
    expect(component.isSubmitting()).toBe(false);
    expect(component.canEdit()).toBe(false);
  });

  it('should compute registryInProgress from revisionState', () => {
    const { fixture, component } = setup();

    expect(component.registryInProgress()).toBe(false);

    fixture.componentRef.setInput('registry', {
      ...MOCK_REGISTRY,
      revisionState: RevisionReviewStates.RevisionInProgress,
    });
    fixture.detectChanges();
    expect(component.registryInProgress()).toBe(true);
  });

  it('should compute registryApproved from revisionState', () => {
    const { fixture, component } = setup();

    expect(component.registryApproved()).toBe(true);

    fixture.componentRef.setInput('registry', {
      ...MOCK_REGISTRY,
      revisionState: RevisionReviewStates.RevisionInProgress,
    });
    fixture.detectChanges();
    expect(component.registryApproved()).toBe(false);
  });

  it('should compute registryAcceptedUnapproved when both conditions met', () => {
    const { fixture, component } = setup();

    expect(component.registryAcceptedUnapproved()).toBe(false);

    fixture.componentRef.setInput('registry', {
      ...MOCK_REGISTRY,
      revisionState: RevisionReviewStates.Unapproved,
      reviewsState: RegistrationReviewStates.Accepted,
    });
    fixture.detectChanges();
    expect(component.registryAcceptedUnapproved()).toBe(true);
  });

  it('should label single revision as original with version 0', () => {
    const { component } = setup([createMockSchemaResponse('single', RevisionReviewStates.Approved, true)]);

    expect(component.revisions()).toEqual([{ id: 'single', label: 'registry.overview.original', version: 0 }]);
  });

  it('should label middle revisions as update', () => {
    const { component } = setup([
      createMockSchemaResponse('r-1', RevisionReviewStates.Approved, false),
      createMockSchemaResponse('r-2', RevisionReviewStates.Approved, false),
      createMockSchemaResponse('r-3', RevisionReviewStates.Approved, true),
    ]);

    expect(component.revisions()).toEqual([
      { id: 'r-1', label: 'registry.overview.latest', version: 2 },
      { id: 'r-2', label: 'registry.overview.update', version: 1 },
      { id: 'r-3', label: 'registry.overview.original', version: 0 },
    ]);
  });

  it('should mark correct revision as selected', () => {
    const { fixture } = setup();
    let buttons = fixture.nativeElement.querySelectorAll('p-button');

    expect(buttons[0].classList.contains('current-revision')).toBe(true);
    expect(buttons[1].classList.contains('current-revision')).toBe(false);

    fixture.componentRef.setInput('selectedRevisionIndex', 1);
    fixture.detectChanges();

    buttons = fixture.nativeElement.querySelectorAll('p-button');
    expect(buttons[0].classList.contains('current-revision')).toBe(false);
    expect(buttons[1].classList.contains('current-revision')).toBe(true);
  });

  it('should emit updateRegistration with registry id on startUpdateRegistration', () => {
    const { component } = setup();
    const spy = vi.fn();
    component.updateRegistration.subscribe(spy);

    component.startUpdateRegistration();

    expect(spy).toHaveBeenCalledWith(MOCK_REGISTRY.id);
  });

  it('should not emit updateRegistration when registry id is missing on startUpdateRegistration', () => {
    const { fixture, component } = setup();
    const spy = vi.fn();
    component.updateRegistration.subscribe(spy);
    fixture.componentRef.setInput('registry', { ...MOCK_REGISTRY, id: '' });
    fixture.detectChanges();

    component.startUpdateRegistration();

    expect(spy).not.toHaveBeenCalled();
  });

  it('should emit continueUpdate on continueUpdateHandler', () => {
    const { component } = setup();
    const spy = vi.fn();
    component.continueUpdate.subscribe(spy);

    component.continueUpdateHandler();

    expect(spy).toHaveBeenCalled();
  });
});
