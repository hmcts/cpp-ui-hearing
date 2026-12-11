export interface AppConfig {
  apiRoot: string;
  appUrl: string;
  bulkResultEnforcementMaxSelection?: number;
  compressionEnabled?: boolean;
  cppHomeUrl?: string;
  idamProfilePage: string;
  idamLogoutPage: string;
  idamServicesPage: string;
  pollingInterval: number;
  feedbackUrl: string;
  guidanceUrl: string;
}
