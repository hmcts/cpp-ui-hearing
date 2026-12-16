import { provideCppFakeSession } from '@cpp/core';
import { provideStoreDevtools } from '@ngrx/store-devtools';

export const environment = {
  production: false,
  providers: [
    provideCppFakeSession({
      defaultUserId: '93c60ef2-d6d4-4586-b885-1c1aa529b1ed',
      queryParamInitializer: true
    }),
    provideStoreDevtools({ connectInZone: true })
  ]
};
