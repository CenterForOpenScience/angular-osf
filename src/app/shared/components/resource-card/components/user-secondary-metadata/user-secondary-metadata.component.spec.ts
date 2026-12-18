import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserRelatedCounts } from '@osf/shared/models/user-related-counts/user-related-counts.model';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { UserSecondaryMetadataComponent } from './user-secondary-metadata.component';

describe('UserSecondaryMetadataComponent', () => {
  let component: UserSecondaryMetadataComponent;
  let fixture: ComponentFixture<UserSecondaryMetadataComponent>;

  const mockUserRelatedCounts: UserRelatedCounts = {
    projects: 2,
    registrations: 1,
    preprints: 3,
    employment: 'OSF',
    education: 'University',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserSecondaryMetadataComponent],
      providers: [provideOSFCore()],
    });

    fixture = TestBed.createComponent(UserSecondaryMetadataComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it('should default isDataLoading to true', () => {
    fixture.detectChanges();

    expect(component.isDataLoading()).toBe(true);
  });

  it('should update when userRelatedCounts input changes', () => {
    fixture.componentRef.setInput('isDataLoading', false);
    fixture.componentRef.setInput('userRelatedCounts', mockUserRelatedCounts);
    fixture.detectChanges();

    expect(component.userRelatedCounts()).toEqual(mockUserRelatedCounts);

    const updatedCounts: UserRelatedCounts = {
      ...mockUserRelatedCounts,
      projects: 5,
    };

    fixture.componentRef.setInput('userRelatedCounts', updatedCounts);
    fixture.detectChanges();

    expect(component.userRelatedCounts()).toEqual(updatedCounts);
    expect(component.userRelatedCounts()?.projects).toBe(5);
  });
});
