import { MockComponents, MockProvider } from 'ng-mocks';

import { of } from 'rxjs';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IS_XSMALL } from '@osf/shared/helpers/breakpoints.tokens';
import { ResourceCardService } from '@osf/shared/services/resource-card.service';
import { ResourceType } from '@shared/enums/resource-type.enum';
import { ResourceModel } from '@shared/models/search/resource.model';

import { MOCK_USER_RELATED_COUNTS } from '@testing/mocks/data.mock';
import { MOCK_AGENT_RESOURCE, MOCK_RESOURCE } from '@testing/mocks/resource.mock';
import { provideOSFCore } from '@testing/osf.testing.provider';

import { DataResourcesComponent } from '../data-resources/data-resources.component';

import { FileSecondaryMetadataComponent } from './components/file-secondary-metadata/file-secondary-metadata.component';
import { PreprintSecondaryMetadataComponent } from './components/preprint-secondary-metadata/preprint-secondary-metadata.component';
import { ProjectSecondaryMetadataComponent } from './components/project-secondary-metadata/project-secondary-metadata.component';
import { RegistrationSecondaryMetadataComponent } from './components/registration-secondary-metadata/registration-secondary-metadata.component';
import { UserSecondaryMetadataComponent } from './components/user-secondary-metadata/user-secondary-metadata.component';
import { ResourceCardComponent } from './resource-card.component';

describe('ResourceCardComponent', () => {
  let component: ResourceCardComponent;
  let fixture: ComponentFixture<ResourceCardComponent>;

  const mockUserCounts = MOCK_USER_RELATED_COUNTS;
  const mockResource: ResourceModel = MOCK_RESOURCE;
  const mockAgentResource: ResourceModel = MOCK_AGENT_RESOURCE;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        ResourceCardComponent,
        ...MockComponents(
          DataResourcesComponent,
          UserSecondaryMetadataComponent,
          RegistrationSecondaryMetadataComponent,
          ProjectSecondaryMetadataComponent,
          PreprintSecondaryMetadataComponent,
          FileSecondaryMetadataComponent
        ),
      ],
      providers: [
        provideOSFCore(),
        MockProvider(ResourceCardService, {
          getUserRelatedCounts: vi.fn().mockReturnValue(of(mockUserCounts)),
        }),
        MockProvider(IS_XSMALL, of(false)),
      ],
    });

    fixture = TestBed.createComponent(ResourceCardComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should have ResourceType enum available', () => {
    expect(component.ResourceType).toBe(ResourceType);
  });

  it('should accept resource input', () => {
    fixture.componentRef.setInput('resource', mockResource);

    expect(component.resource()).toEqual(mockResource);
  });

  it('should have isSmall signal from IS_XSMALL', () => {
    expect(component.isSmall()).toBe(false);
  });

  it('should return true for isRegistration when resource is Registration', () => {
    fixture.componentRef.setInput('resource', mockResource);

    expect(component.isRegistration()).toBe(true);
  });

  it('should return true for isRegistration when resource is RegistrationComponent', () => {
    fixture.componentRef.setInput('resource', {
      ...mockResource,
      resourceType: ResourceType.RegistrationComponent,
    });

    expect(component.isRegistration()).toBe(true);
  });

  it('should return false for isRegistration when resource is not a registration', () => {
    fixture.componentRef.setInput('resource', mockAgentResource);

    expect(component.isRegistration()).toBe(false);
  });

  it('should not fetch user counts when data is already loaded', () => {
    fixture.componentRef.setInput('resource', mockAgentResource);
    component.dataIsLoaded.set(true);

    const getUserCountsSpy = vi.spyOn(TestBed.inject(ResourceCardService), 'getUserRelatedCounts');

    component.onOpen();

    expect(getUserCountsSpy).not.toHaveBeenCalled();
  });

  it('should not fetch user counts when resource type is not Agent', () => {
    fixture.componentRef.setInput('resource', mockResource);

    const getUserCountsSpy = vi.spyOn(TestBed.inject(ResourceCardService), 'getUserRelatedCounts');

    component.onOpen();

    expect(getUserCountsSpy).not.toHaveBeenCalled();
  });

  it('should not fetch user counts when absoluteUrl has no user id', () => {
    fixture.componentRef.setInput('resource', {
      ...mockAgentResource,
      absoluteUrl: 'https://api.osf.io/v2/users/',
    });

    const getUserCountsSpy = vi.spyOn(TestBed.inject(ResourceCardService), 'getUserRelatedCounts');

    component.onOpen();

    expect(getUserCountsSpy).not.toHaveBeenCalled();
  });

  it('should fetch user counts and mark data loaded for Agent resources', () => {
    fixture.componentRef.setInput('resource', mockAgentResource);

    const getUserCountsSpy = vi.spyOn(TestBed.inject(ResourceCardService), 'getUserRelatedCounts');

    component.onOpen();

    expect(getUserCountsSpy).toHaveBeenCalledWith('user-123');
    expect(component.userRelatedCounts()).toEqual(mockUserCounts);
    expect(component.dataIsLoaded()).toBe(true);
    expect(component.isLoading()).toBe(false);
  });

  it('should extract user id from absoluteUrl path', () => {
    fixture.componentRef.setInput('resource', {
      ...mockAgentResource,
      absoluteUrl: 'https://api.osf.io/v2/users/simple-id-without-slash',
    });

    const getUserCountsSpy = vi.spyOn(TestBed.inject(ResourceCardService), 'getUserRelatedCounts');

    component.onOpen();

    expect(getUserCountsSpy).toHaveBeenCalledWith('simple-id-without-slash');
  });
});
