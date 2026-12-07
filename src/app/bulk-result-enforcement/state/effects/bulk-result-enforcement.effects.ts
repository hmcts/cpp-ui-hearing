import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { BulkResultEnforcementActions } from '../actions';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

@Injectable()
export class BulkResultEnforcementEffects {
  searchBulkResultEnforcement$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultEnforcementActions.searchBulkResultEnforcement),
      switchMap(({ filterOptions, resetSelection }) =>
        this.bulkResultEnforcementService.getHearings(filterOptions).pipe(
          map(({ hearings, totalPages, totalMatched }) =>
            BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
              hearings,
              totalPages,
              totalMatched,
              resetSelection
            })
          ),
          catchError(() =>
            of(
              BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
                hearings: [],
                totalPages: 0,
                totalMatched: 0,
                resetSelection
              })
            )
          )
        )
      )
    )
  );

  constructor(
    private actions$: Actions,
    private bulkResultEnforcementService: BulkResultEnforcementService
  ) {}
}
