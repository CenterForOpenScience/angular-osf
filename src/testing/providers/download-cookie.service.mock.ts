import { Mock } from 'vitest';

import { DownloadCookieService } from '@core/services/download-cookie.service';

export type DownloadCookieServiceMockType = Partial<DownloadCookieService> & {
  initialize: Mock<() => void>;
};

export const DownloadCookieServiceMock = {
  simple() {
    return {
      initialize: vi.fn(),
    } as DownloadCookieServiceMockType;
  },
};
