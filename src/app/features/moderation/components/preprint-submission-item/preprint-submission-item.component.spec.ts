import { MockComponents, MockPipe } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { ContributorsListComponent } from '@osf/shared/components/contributors-list/contributors-list.component';
import { IconComponent } from '@osf/shared/components/icon/icon.component';
import { TruncatedTextComponent } from '@osf/shared/components/truncated-text/truncated-text.component';
import { ReviewActionTrigger } from '@osf/shared/enums/trigger-action.enum';
import { DateAgoPipe } from '@osf/shared/pipes/date-ago.pipe';

import { MOCK_PREPRINT_SUBMISSION } from '@testing/mocks/submission.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';

import { SubmissionReviewStatus } from '../../enums';
import { PreprintSubmissionModel } from '../../models';

import { PreprintSubmissionItemComponent } from './preprint-submission-item.component';

describe('PreprintSubmissionItemComponent', () => {
  let component: PreprintSubmissionItemComponent;
  let fixture: ComponentFixture<PreprintSubmissionItemComponent>;

  const mockSubmission: PreprintSubmissionModel = MOCK_PREPRINT_SUBMISSION;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        PreprintSubmissionItemComponent,
        ...MockComponents(IconComponent, ContributorsListComponent, TruncatedTextComponent),
        MockPipe(DateAgoPipe),
      ],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(PreprintSubmissionItemComponent);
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

  it('should emit loadContributors when accordion opens', () => {
    const loadContributorsSpy = vi.fn();
    component.loadContributors.subscribe(loadContributorsSpy);

    fixture.debugElement.query(By.css('p-accordion')).triggerEventHandler('onOpen', null);

    expect(loadContributorsSpy).toHaveBeenCalled();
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
      totalContributors: 5,
    });
    fixture.detectChanges();

    expect(component.hasMoreContributors()).toBe(true);
  });

  it('should not report hasMoreContributors when all contributors are loaded', () => {
    expect(component.hasMoreContributors()).toBe(false);
  });
});
