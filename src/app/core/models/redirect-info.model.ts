export interface RedirectInfo {
  id: string;
  redirectUrl?: string;
  redirectAutomatically: boolean;
}

export interface PendingRedirectInfo extends RedirectInfo {
  pathKey: string;
}
