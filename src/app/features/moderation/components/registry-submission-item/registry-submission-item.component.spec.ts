import { MockComponents, MockPipe } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { ContributorsListComponent } from '@osf/shared/components/contributors-list/contributors-list.component';
import { FunderAwardsListComponent } from '@osf/shared/components/funder-awards-list/funder-awards-list.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { TruncatedTextComponent } from '@osf/shared/components/truncated-text/truncated-text.component';
import { ReviewActionTrigger } from '@osf/shared/enums/trigger-action.enum';
import { DateAgoPipe } from '@osf/shared/pipes/date-ago.pipe';

import { MOCK_CONTRIBUTOR } from '@testing/mocks/contributors.mock';
import { MOCK_REGISTRY_MODERATIONS } from '@testing/mocks/registry-moderation.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';

import { SubmissionReviewStatus } from '../../enums';
import { RegistryModeration } from '../../models';

import { RegistrySubmissionItemComponent } from './registry-submission-item.component';

describe('RegistrySubmissionItemComponent', () => {
  let component: RegistrySubmissionItemComponent;
  let fixture: ComponentFixture<RegistrySubmissionItemComponent>;

  const mockSubmission: RegistryModeration = MOCK_REGISTRY_MODERATIONS[0];

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        RegistrySubmissionItemComponent,
        ...MockComponents(IconComponent, ContributorsListComponent, TruncatedTextComponent, FunderAwardsListComponent),
        MockPipe(DateAgoPipe),
      ],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(RegistrySubmissionItemComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('status', SubmissionReviewStatus.Pending);
    fixture.componentRef.setInput('submission', mockSubmission);
    fixture.detectChanges();
  });

  it('should toggle history', () => {
    expect(component.showAll).toBe(false);

    component.toggleHistory();
    expect(component.showAll).toBe(true);

    component.toggleHistory();
    expect(component.showAll).toBe(false);
  });

  it('should emit selected when title button is clicked', () => {
    const selectedSpy = vi.fn();
    component.selected.subscribe(selectedSpy);

    fixture.debugElement.query(By.css('p-button')).triggerEventHandler('onClick', null);

    expect(selectedSpy).toHaveBeenCalled();
  });

  it('should emit loadAdditionalData when accordion opens', () => {
    const loadAdditionalDataSpy = vi.fn();
    component.loadAdditionalData.subscribe(loadAdditionalDataSpy);

    fixture.debugElement.query(By.css('p-accordion')).triggerEventHandler('onOpen', null);

    expect(loadAdditionalDataSpy).toHaveBeenCalled();
  });

  it('should emit loadMoreContributors from contributors list', () => {
    const loadMoreSpy = vi.fn();
    component.loadMoreContributors.subscribe(loadMoreSpy);

    fixture.debugElement
      .query(By.directive(ContributorsListComponent))
      .triggerEventHandler('loadMoreContributors', null);

    expect(loadMoreSpy).toHaveBeenCalled();
  });

  it('should exclude report spam actions from visibleActions', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      actions: [
        ...mockSubmission.actions,
        {
          id: '2',
          trigger: ReviewActionTrigger.ReportSpam,
          fromState: 'pending',
          toState: 'pending',
          dateModified: '2023-01-02',
          creator: { id: 'user-2', name: 'Jane Doe' },
          comment: '',
        },
      ],
    });
    fixture.detectChanges();

    expect(component.visibleActions()).toHaveLength(1);
    expect(component.visibleActions()[0].id).toBe('1');
  });

  it('should report hasMoreContributors when total exceeds loaded', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      contributors: [],
      totalContributors: 5,
    });
    fixture.detectChanges();

    expect(component.hasMoreContributors()).toBe(true);
  });

  it('should not report hasMoreContributors when contributors are missing', () => {
    expect(component.hasMoreContributors()).toBe(false);
  });

  it('should not report hasMoreContributors when all contributors are loaded', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      contributors: [MOCK_CONTRIBUTOR],
      totalContributors: 1,
    });
    fixture.detectChanges();

    expect(component.hasMoreContributors()).toBe(false);
  });

  it('should render title as heading when rejected', () => {
    fixture.componentRef.setInput('status', SubmissionReviewStatus.Rejected);
    fixture.detectChanges();

    expect(component.isRejected()).toBe(true);
    expect(fixture.nativeElement.querySelector('h4')?.textContent).toContain(mockSubmission.title);
    expect(fixture.debugElement.query(By.css('p-button'))).toBeNull();
  });

  it('should expose details panel id for accordion toggle', () => {
    expect(component.detailsPanelId()).toBe(`registry-submission-details-${mockSubmission.id}`);
    expect(fixture.nativeElement.querySelector(`#registry-submission-details-${mockSubmission.id}`)).toBeTruthy();

    const toggle = fixture.nativeElement.querySelector('.submission-accordion-toggle');
    expect(toggle?.getAttribute('aria-controls')).toBe(`registry-submission-details-${mockSubmission.id}`);
  });

  it('should show public registration status when public and not embargoed', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      public: true,
      embargoEndDate: null,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('registry.overview.statuses.accepted.text');
  });

  it('should show embargo end date status when embargoed', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      public: false,
      embargoEndDate: '2024-01-15',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('moderation.registryEmbargoedWithEndDate');
    expect(fixture.nativeElement.textContent).toContain('Jan 15, 2024');
  });

  it('should show with no embargo for accepted actions', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      actions: [
        {
          id: '2',
          trigger: 'manual',
          fromState: 'pending',
          toState: 'accepted',
          dateModified: '2023-01-02',
          creator: { id: 'user-2', name: 'Jane Doe' },
          comment: '',
        },
      ],
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('moderation.withNoEmbargo');
  });

  it('should show history button and toggle when multiple actions exist', () => {
    fixture.componentRef.setInput('submission', {
      ...mockSubmission,
      actions: [
        mockSubmission.actions[0],
        {
          id: '2',
          trigger: 'manual',
          fromState: 'pending',
          toState: 'accepted',
          dateModified: '2023-01-02',
          creator: { id: 'user-2', name: 'Jane Doe' },
          comment: '',
        },
      ],
    });
    fixture.detectChanges();

    const buttons = fixture.debugElement.queryAll(By.css('p-button'));
    const historyButton = buttons[buttons.length - 1];
    expect(historyButton.componentInstance.label).toBe('moderation.showHistory');

    historyButton.triggerEventHandler('onClick', null);
    fixture.detectChanges();

    expect(component.showAll).toBe(true);
    expect(historyButton.componentInstance.label).toBe('common.buttons.hide');
  });
});
