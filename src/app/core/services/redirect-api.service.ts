import { map, Observable } from 'rxjs';

import { inject, Injectable } from '@angular/core';

import { RedirectProviderType } from '@core/enums/redirect-provider-type.enum';
import { RedirectInfo } from '@core/models/redirect-info.model';
import { RedirectResponseJsonApi } from '@core/models/redirect-response-json-api.model';
import { ENVIRONMENT } from '@core/provider/environment.provider';
import { FileResponseJsonApi } from '@osf/shared/models/files/file-json-api.model';
import { JsonApiService } from '@osf/shared/services/json-api.service';

const PROVIDER_FIELD_TYPES: Record<RedirectProviderType, string> = {
  [RedirectProviderType.Preprints]: 'preprint-providers',
  [RedirectProviderType.Registrations]: 'registration-providers',
  [RedirectProviderType.Collections]: 'collection-providers',
};

@Injectable({
  providedIn: 'root',
})
export class RedirectApiService {
  private readonly jsonApiService = inject(JsonApiService);
  private readonly environment = inject(ENVIRONMENT);

  private get apiUrl() {
    return `${this.environment.apiDomainUrl}/v2`;
  }

  getProviderRedirectInfo(type: RedirectProviderType, id: string): Observable<RedirectInfo> {
    const url = `${this.apiUrl}/providers/${type}/${id}/`;
    const params = { [`fields[${PROVIDER_FIELD_TYPES[type]}]`]: 'redirect_automatically' };

    return this.jsonApiService
      .get<RedirectResponseJsonApi>(url, params)
      .pipe(map((response) => this.mapRedirect(response)));
  }

  getFileRedirectInfo(id: string): Observable<RedirectInfo | null> {
    const url = `${this.apiUrl}/files/${id}/`;
    const params = { 'fields[files]': 'guid,redirect_automatically' };

    return this.jsonApiService.get<FileResponseJsonApi>(url, params).pipe(
      map(({ data }) =>
        data.attributes.guid
          ? {
              id: data.attributes.guid,
              redirectUrl: data.links?.redirect_url,
              redirectAutomatically: data.attributes.redirect_automatically ?? false,
            }
          : null
      )
    );
  }

  private mapRedirect(response: RedirectResponseJsonApi): RedirectInfo {
    return {
      id: response.data.id,
      redirectUrl: response.data.links?.redirect_url,
      redirectAutomatically: response.data.attributes.redirect_automatically ?? false,
    };
  }
}
