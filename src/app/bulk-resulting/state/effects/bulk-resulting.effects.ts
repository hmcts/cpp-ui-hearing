import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, switchMap, takeUntil } from 'rxjs/operators';
import { of } from 'rxjs';
import { getCPPDate } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultingActions } from '../actions';
import { BulkResultingService } from '../../services/bulk-resulting.service';
import { toSearchError } from '../../utils/bulk-resulting.helper';

@Injectable()
export class BulkResultingEffects {
  private readonly _cppDateUtil = getCPPDate();

  searchBulkResulting$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.searchBulkResulting),
      switchMap(({ filterOptions, resetSelection }) =>
        this.bulkResultingService.getHearings(filterOptions).pipe(
          map(result =>
            BulkResultingActions.searchBulkResultingSuccess({
              result,
              filterOptions,
              resetSelection
            })
          ),
          catchError((error: unknown) =>
            of(
              BulkResultingActions.searchBulkResultingFailure({
                error: toSearchError(error),
                resetSelection
              })
            )
          ),
          // a reset while the search is in flight discards its answer
          takeUntil(this.actions$.pipe(ofType(BulkResultingActions.resetBulkResulting)))
        )
      )
    )
  );

  parseActionCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.parseActionCode),
      switchMap(({ actionCode }) => {
        const orderedDate = this._cppDateUtil.format(new Date(), this._cppDateUtil.US_DATE_FORMAT);

        return this.notepadParserService
          .fetchParsedResultDefinition({ orderedDate, shortCode: actionCode })
          .pipe(
            map(parsedResult => BulkResultingActions.parseActionCodeSuccess({ parsedResult })),
            catchError((error: Error) =>
              of(BulkResultingActions.parseActionCodeFailure({ error: error.message }))
            )
          );
      })
    )
  );

  constructor(
    private actions$: Actions,
    private bulkResultingService: BulkResultingService,
    private notepadParserService: NotepadParserService
  ) {}
}
