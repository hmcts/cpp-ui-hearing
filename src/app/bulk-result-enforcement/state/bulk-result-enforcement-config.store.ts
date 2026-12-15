import { inject } from '@angular/core';
import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { BulkResultingConfigResponse } from '../model';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';

export interface BulkResultEnforcementConfigState {
  maxBatchSize: number;
}

export const initialBulkResultEnforcementConfigState: BulkResultEnforcementConfigState = {
  maxBatchSize: 0
};

export const withBulkResultingConfig = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementConfigState),
    withMethods((store, bulkResultEnforcementService = inject(BulkResultEnforcementService)) => ({
      hasConfig: () => store.maxBatchSize() > 0,
      loadConfig: (): Observable<BulkResultingConfigResponse> =>
        bulkResultEnforcementService
          .getConfig()
          .pipe(tap(({ maxBatchSize }) => patchState(store, () => ({ maxBatchSize }))))
    }))
  );
