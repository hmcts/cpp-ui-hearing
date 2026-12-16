import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState
} from '@ngrx/signals';
import { RotaBusinessType } from '@cpp/reference-data';
import { SelectOption } from '@cpp/pdk';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';

export interface BulkResultEnforcementBusinessTypesState {
  businessTypes: RotaBusinessType[];
}

export const initialBulkResultEnforcementBusinessTypesState: BulkResultEnforcementBusinessTypesState =
  {
    businessTypes: []
  };

export const withBulkResultEnforcementBusinessTypes = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementBusinessTypesState),
    withComputed(({ businessTypes }) => ({
      businessTypeOptions: computed((): SelectOption<string>[] =>
        [...businessTypes()]
          .sort((a, b) => a.seqNum - b.seqNum)
          .map(({ typeCode, typeDescription }) => ({ value: typeCode, label: typeDescription }))
      ),
      businessTypeDescriptionsByCode: computed(
        (): Record<string, string> =>
          businessTypes().reduce<Record<string, string>>(
            (descriptionsByCode, { typeCode, typeDescription }) => {
              descriptionsByCode[typeCode] = typeDescription;
              return descriptionsByCode;
            },
            {}
          )
      )
    })),
    withMethods((store, bulkResultEnforcementService = inject(BulkResultEnforcementService)) => ({
      hasBusinessTypes: () => store.businessTypes().length > 0,
      loadBusinessTypes: (): Observable<RotaBusinessType[]> =>
        bulkResultEnforcementService.getBusinessTypes().pipe(
          tap(businessTypes => patchState(store, () => ({ businessTypes }))),
          // Business type is only an optional filter on this screen — if the
          // reference-data service fails (e.g. a 404), proceed with none
          // rather than blocking the whole bulk-resulting journey.
          catchError(() => of([]))
        )
    }))
  );
