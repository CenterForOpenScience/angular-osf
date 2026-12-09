import { ResourceLinksJsonApi } from '@osf/shared/models/common/json-api/links.model';
import { JsonApiResource } from '@osf/shared/models/common/json-api/resource.model';
import { ItemResponse } from '@osf/shared/models/common/json-api/responses.model';

export type RedirectResponseJsonApi = ItemResponse<RedirectDataJsonApi>;

export interface RedirectDataJsonApi extends JsonApiResource<string, RedirectAttributesJsonApi> {
  links?: Pick<ResourceLinksJsonApi, 'redirect_url'>;
}

export interface RedirectAttributesJsonApi {
  redirect_automatically: boolean;
}
