import { MockProvider } from 'ng-mocks';

import { firstValueFrom, of } from 'rxjs';

import { TestBed } from '@angular/core/testing';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { JsonApiService } from '@osf/shared/services/json-api.service';

import { MOCK_API_URL, provideMockEnvironment } from '@testing/providers/environment.provider.mock';
import { JsonApiServiceMock, JsonApiServiceMockType } from '@testing/providers/json-api.service.mock';

import { RedirectApiService } from './redirect-api.service';

describe('RedirectApiService', () => {
  let service: RedirectApiService;
  let jsonApiService: JsonApiServiceMockType;

  const redirectUrl = 'https://external.example/resource';

  beforeEach(() => {
    jsonApiService = JsonApiServiceMock.simple();

    TestBed.configureTestingModule({
      providers: [RedirectApiService, MockProvider(JsonApiService, jsonApiService), provideMockEnvironment()],
    });

    service = TestBed.inject(RedirectApiService);
  });

  it.each([
    [RedirectProviderType.Preprints, 'preprint-providers'],
    [RedirectProviderType.Registrations, 'registration-providers'],
    [RedirectProviderType.Collections, 'collection-providers'],
  ] as const)('maps provider redirect info for %s', async (type, fieldType) => {
    jsonApiService.get.mockReturnValue(
      of({
        data: {
          id: 'provider-1',
          attributes: { redirect_automatically: true },
          links: { redirect_url: redirectUrl },
        },
      })
    );

    const result = await firstValueFrom(service.getProviderRedirectInfo(type, 'provider-1'));

    expect(jsonApiService.get).toHaveBeenCalledWith(`${MOCK_API_URL}/providers/${type}/provider-1/`, {
      [`fields[${fieldType}]`]: 'redirect_automatically',
    });
    expect(result).toEqual({
      id: 'provider-1',
      redirectUrl,
      redirectAutomatically: true,
    });
  });

  it('defaults provider redirectAutomatically to false when missing', async () => {
    jsonApiService.get.mockReturnValue(
      of({
        data: {
          id: 'provider-1',
          attributes: {},
          links: {},
        },
      })
    );

    const result = await firstValueFrom(service.getProviderRedirectInfo(RedirectProviderType.Preprints, 'provider-1'));

    expect(result).toEqual({
      id: 'provider-1',
      redirectUrl: undefined,
      redirectAutomatically: false,
    });
  });

  it('maps file redirect info when guid is present', async () => {
    jsonApiService.get.mockReturnValue(
      of({
        data: {
          id: 'file-1',
          attributes: { guid: 'fileguid', redirect_automatically: true },
          links: { redirect_url: redirectUrl },
        },
      })
    );

    const result = await firstValueFrom(service.getFileRedirectInfo('file-1'));

    expect(jsonApiService.get).toHaveBeenCalledWith(`${MOCK_API_URL}/files/file-1/`, {
      'fields[files]': 'guid,redirect_automatically',
    });
    expect(result).toEqual({
      id: 'fileguid',
      redirectUrl,
      redirectAutomatically: true,
    });
  });

  it('returns null when file has no guid', async () => {
    jsonApiService.get.mockReturnValue(
      of({
        data: {
          id: 'file-1',
          attributes: { guid: null, redirect_automatically: false },
          links: { redirect_url: redirectUrl },
        },
      })
    );

    const result = await firstValueFrom(service.getFileRedirectInfo('file-1'));

    expect(result).toBeNull();
  });

  it('defaults file redirectAutomatically to false when missing', async () => {
    jsonApiService.get.mockReturnValue(
      of({
        data: {
          id: 'file-1',
          attributes: { guid: 'fileguid' },
          links: { redirect_url: redirectUrl },
        },
      })
    );

    const result = await firstValueFrom(service.getFileRedirectInfo('file-1'));

    expect(result).toEqual({
      id: 'fileguid',
      redirectUrl,
      redirectAutomatically: false,
    });
  });
});
