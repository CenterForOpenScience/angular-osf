import { DownloadCookieResponse } from '@core/models/download-cookie-response.model';

const downloadCookieResponse: DownloadCookieResponse = {
  meta: {
    expires_in: 3600,
  },
};

export function getDownloadCookieData(overrides?: Partial<DownloadCookieResponse['meta']>): DownloadCookieResponse {
  return structuredClone({
    meta: {
      ...downloadCookieResponse.meta,
      ...overrides,
    },
  });
}
