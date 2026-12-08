import { ResourceType } from '@osf/shared/enums/resource-type.enum';
import { CurrentResource } from '@osf/shared/models/current-resource.model';

export class SetRedirectResource {
  static readonly type = '[Current Resource] Set Redirect Resource';

  constructor(public resource: CurrentResource) {}
}

export class GetResource {
  static readonly type = '[ResourceType] Get Resource';

  constructor(
    public resourceId: string,
    public refresh = false
  ) {}
}

export class GetResourceDetails {
  static readonly type = '[Current Resource] Get Resource Details';

  constructor(
    public resourceId: string,
    public resourceType: ResourceType
  ) {}
}

export class GetResourceWithChildren {
  static readonly type = '[Current Resource] Get Resource With Children';

  constructor(
    public rootParentId: string,
    public resourceId: string,
    public resourceType: ResourceType,
    public includeAncestors = false
  ) {}
}
