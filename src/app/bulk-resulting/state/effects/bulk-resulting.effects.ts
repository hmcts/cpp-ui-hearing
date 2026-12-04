import { Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';
import { getCPPDate } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultingActions } from '../actions';
import { BulkResultingService } from '../../services/bulk-resulting.service';

@Injectable()
export class BulkResultingEffects {
  private readonly _cppDateUtil = getCPPDate();

  searchBulkResulting$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.searchBulkResulting),
      switchMap(({ filterOptions, resetSelection }) =>
        this.bulkResultingService.getHearings(filterOptions).pipe(
          map(({ hearings, totalPages, totalMatched }) =>
            BulkResultingActions.searchBulkResultingSuccess({
              hearings,
              totalPages,
              totalMatched,
              resetSelection
            })
          ),
          catchError(() =>
            of(
              BulkResultingActions.searchBulkResultingSuccess({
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
