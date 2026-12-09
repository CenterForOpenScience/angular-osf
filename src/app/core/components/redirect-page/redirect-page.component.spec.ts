import { MockProvider } from 'ng-mocks';

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WINDOW } from '@core/provider/window.provider';
import { RedirectLinkService } from '@core/services/redirect-link.service';

import { provideOSFCore } from '@testing/osf.testing.provider';

import { RedirectPageComponent } from './redirect-page.component';

const REDIRECT_URL = 'https://example.com';

describe('RedirectPageComponent', () => {
  let component: RedirectPageComponent;
  let fixture: ComponentFixture<RedirectPageComponent>;
  let locationMock: { href: string };
  let historyMock: { back: ReturnType<typeof vi.fn> };

  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(redirectUrl: string | null = REDIRECT_URL) {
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
        {
          provide: RedirectLinkService,
          useValue: {
            consumePageRedirectUrl: () => redirectUrl,
          },
        },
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

  it('should expose redirectDestination from cached redirect URL', () => {
    setup(REDIRECT_URL);
    expect(component.redirectDestination()).toBe(REDIRECT_URL);
  });

  it('should fall back to empty redirectDestination when redirect URL is missing', () => {
    setup(null);
    expect(component.redirectDestination()).toBe('');
  });

  it('should render continue link and go back button', () => {
    setup(REDIRECT_URL);
    const continueLink = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(continueLink.getAttribute('href')).toBe(REDIRECT_URL);
    expect(fixture.nativeElement.querySelector('button')).toBeTruthy();
  });

  it('should go back in history when go back is clicked', () => {
    setup(REDIRECT_URL);
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    expect(historyMock.back).toHaveBeenCalled();
  });

  it('should not redirect when redirectDestination is empty', () => {
    vi.useFakeTimers();
    setup(null);
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe('');
  });

  it('should automatically redirect after redirectDelay', () => {
    vi.useFakeTimers();
    setup(REDIRECT_URL);
    expect(locationMock.href).toBe('');
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe(REDIRECT_URL);
  });

  it('should not redirect if component is destroyed before redirectDelay', () => {
    vi.useFakeTimers();
    setup(REDIRECT_URL);
    fixture.destroy();
    vi.advanceTimersByTime(component.redirectDelay);
    expect(locationMock.href).toBe('');
  });
});
