import { Observable, of } from 'rxjs';

import { Mock, vi } from 'vitest';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { RedirectInfo } from '@core/models/redirect-info.model';
import { RedirectApiService } from '@core/services/redirect-api.service';

type GetProviderRedirectInfoFn = (type: RedirectProviderType, id: string) => Observable<RedirectInfo>;
type GetFileRedirectInfoFn = (id: string) => Observable<RedirectInfo | null>;

export type RedirectApiServiceMockType = Pick<RedirectApiService, 'getProviderRedirectInfo' | 'getFileRedirectInfo'> & {
  getProviderRedirectInfo: Mock<GetProviderRedirectInfoFn>;
  getFileRedirectInfo: Mock<GetFileRedirectInfoFn>;
};

export class RedirectApiServiceMockBuilder {
  private getProviderRedirectInfoMock: Mock<GetProviderRedirectInfoFn> = vi.fn().mockReturnValue(
    of({
      id: 'provider-1',
      redirectUrl: 'https://example.org/redirect',
      redirectAutomatically: false,
    })
  );
  private getFileRedirectInfoMock: Mock<GetFileRedirectInfoFn> = vi.fn().mockReturnValue(
    of({
      id: 'file-guid-1',
      redirectUrl: 'https://example.org/redirect',
      redirectAutomatically: false,
    })
  );

  static create(): RedirectApiServiceMockBuilder {
    return new RedirectApiServiceMockBuilder();
  }

  withProviderRedirectInfo(info: RedirectInfo): RedirectApiServiceMockBuilder {
    this.getProviderRedirectInfoMock = vi.fn().mockReturnValue(of(info));
    return this;
  }

  withFileRedirectInfo(info: RedirectInfo | null): RedirectApiServiceMockBuilder {
    this.getFileRedirectInfoMock = vi.fn().mockReturnValue(of(info));
    return this;
  }

  withGetProviderRedirectInfo(mockImpl: Mock<GetProviderRedirectInfoFn>): RedirectApiServiceMockBuilder {
    this.getProviderRedirectInfoMock = mockImpl;
    return this;
  }

  withGetFileRedirectInfo(mockImpl: Mock<GetFileRedirectInfoFn>): RedirectApiServiceMockBuilder {
    this.getFileRedirectInfoMock = mockImpl;
    return this;
  }

  build(): RedirectApiServiceMockType {
    return {
      getProviderRedirectInfo: this.getProviderRedirectInfoMock,
      getFileRedirectInfo: this.getFileRedirectInfoMock,
    };
  }
}

export const RedirectApiServiceMock = {
  create() {
    return RedirectApiServiceMockBuilder.create();
  },
  simple() {
    return RedirectApiServiceMockBuilder.create().build();
  },
};
