import { Mock, vi } from 'vitest';

export interface WindowMockType {
  location: {
    href: string;
    pathname?: string;
    origin?: string;
    replace: Mock<(url: string) => void>;
  };
  history: {
    state: Record<string, unknown>;
    back: Mock<() => void>;
  };
}

export const WindowMock = {
  simple(overrides: { href?: string; pathname?: string; origin?: string } = {}): WindowMockType {
    const mock: WindowMockType = {
      location: {
        href: overrides.href ?? '',
        pathname: overrides.pathname,
        origin: overrides.origin,
        replace: vi.fn((url: string) => {
          mock.location.href = url;
        }),
      },
      history: {
        state: {},
        back: vi.fn(),
      },
    };

    return mock;
  },
};
