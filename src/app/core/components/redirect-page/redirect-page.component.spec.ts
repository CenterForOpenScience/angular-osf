import { MockProvider } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WINDOW } from '@core/provider/window.provider';
import { CurrentResource } from '@osf/shared/models/current-resource.model';
import { CurrentResourceSelectors } from '@osf/shared/stores/current-resource/current-resource.selectors';

import { provideOSFCore } from '@testing/osf.testing.provider';
import { provideMockStore } from '@testing/providers/store-provider.mock';

import { RedirectPageComponent } from './redirect-page.component';

const mockResource: CurrentResource = {
  id: 'mock-resource-id',
  type: 'mock-resource-type',
  redirectUrl: 'https://example.com',
  permissions: [],
  redirectAutomatically: false,
};

describe('RedirectPageComponent', () => {
  let component: RedirectPageComponent;
  let fixture: ComponentFixture<RedirectPageComponent>;
  let locationMock: { href: string };
  let historyMock: { back: ReturnType<typeof vi.fn> };

  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(override: Partial<CurrentResource> = {}) {
    locationMock = { href: '' };
    historyMock = { back: vi.fn() };

    TestBed.configureTestingModule({
      imports: [RedirectPageComponent],
      providers: [
        provideOSFCore(),
        MockProvider(WINDOW, {
          location: locationMock,
          history: historyMock,
        } as unknown as Window),
        provideMockStore({
          signals: [
            {
              selector: CurrentResourceSelectors.getCurrentResource,
              value: { ...mockResource, ...override },
            },
          ],
        }),
      ],
    });

    fixture = TestBed.createComponent(RedirectPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('should create', () => {
    setup();
    expect(component).toBeTruthy();
  });

  it('should expose redirectDestination when resource has redirect URL', () => {
    setup();
    expect(component.redirectDestination()).toBe(mockResource.redirectUrl);
  });

  it('should fall back to empty redirectDestination when redirect URL is missing', () => {
    setup({ redirectUrl: undefined });
    expect(component.redirectDestination()).toBe('');
  });

  it('should render continue link and go back button', () => {
    setup();
    const continueLink = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(continueLink.getAttribute('href')).toBe(mockResource.redirectUrl);
    expect(fixture.nativeElement.querySelector('button')).toBeTruthy();
  });

  it('should go back in history when go back is clicked', () => {
    setup();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(historyMock.back).toHaveBeenCalled();
  });

  it('should not redirect when redirectDestination is empty', () => {
    vi.useFakeTimers();
    setup({ redirectUrl: undefined });
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe('');
  });

  it('should automatically redirect after redirectDelay', () => {
    vi.useFakeTimers();
    setup();
    expect(locationMock.href).toBe('');
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe(mockResource.redirectUrl);
  });

  it('should not redirect if component is destroyed before redirectDelay', () => {
    vi.useFakeTimers();
    setup();
    fixture.destroy();
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe('');
  });
});
