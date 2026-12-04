import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, mergeMap, switchMap, takeUntil, tap } from 'rxjs/operators';
import { of } from 'rxjs';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultingActions } from '../actions';
import { BulkResultingService } from '../../services/bulk-resulting.service';
import { toSearchError } from '../../utils/bulk-resulting.helper';
import {
  BULK_RESULT_ERROR_MESSAGES,
  hasCategory,
  toParsedResultError
} from '../../utils/bulk-result-definitions.helper';
import { BULK_RESULT_HEARING_JURISDICTION } from '../../model';
import { ParsedResult } from '../../../results/results.interfaces';
import { toSubmitError } from '../../utils/bulk-result-submission.helper';
import { BULK_RESULTING_SUBMITTED_PATH } from '../../bulk-resulting.paths';

const isValidBatchSize = (maxBatchSize: unknown): maxBatchSize is number =>
  Number.isInteger(maxBatchSize) && (maxBatchSize as number) >= 1;

@Injectable()
export class BulkResultingEffects {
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

  // the service's batch size caps the selection; the default cap stays when it cannot be read
  loadBulkResultingConfig$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.loadBulkResultingConfig),
      switchMap(() =>
        this.bulkResultingService.getConfig().pipe(
          map(config =>
            isValidBatchSize(config?.maxBatchSize)
              ? BulkResultingActions.loadBulkResultingConfigSuccess({
                  maxBatchSize: config.maxBatchSize
                })
              : BulkResultingActions.loadBulkResultingConfigFailure()
          ),
          catchError(() => of(BulkResultingActions.loadBulkResultingConfigFailure()))
        )
      )
    )
  );

  loadBulkResultDefinitions$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.loadBulkResultDefinitions),
      switchMap(({ hearingDate }) =>
        this.bulkResultingService.getResultDefinitions(hearingDate).pipe(
          map(resultDefinitions =>
            BulkResultingActions.loadBulkResultDefinitionsSuccess({ resultDefinitions })
          ),
          catchError(() => of(BulkResultingActions.loadBulkResultDefinitionsFailure()))
        )
      )
    )
  );

  // each result is parsed on its own, so adding one does not cancel another still loading
  addBulkResult$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.addBulkResult),
      mergeMap(({ resultId, resultDefinition, orderedDate }) =>
        this.notepadParserService
          .fetchParsedResultDefinition(
            { orderedDate, shortCode: resultDefinition.shortCode },
            BULK_RESULT_HEARING_JURISDICTION
          )
          .pipe(
            map((parsedResult: ParsedResult) => {
              // the parser reads the short code as free text, so it can resolve another result
              if (
                !parsedResult ||
                !('resultDefinitionId' in parsedResult) ||
                parsedResult.resultDefinitionId !== resultDefinition.id
              ) {
                return BulkResultingActions.parseBulkResultFailure({
                  resultId,
                  errorMessage: BULK_RESULT_ERROR_MESSAGES.NOT_FOUND
                });
              }
              const errorMessage = toParsedResultError(parsedResult);
              return errorMessage || !hasCategory(parsedResult)
                ? BulkResultingActions.parseBulkResultFailure({
                    resultId,
                    errorMessage: errorMessage ?? BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
                  })
                : BulkResultingActions.parseBulkResultSuccess({ resultId, parsedResult });
            }),
            catchError(() =>
              of(
                BulkResultingActions.parseBulkResultFailure({
                  resultId,
                  errorMessage: BULK_RESULT_ERROR_MESSAGES.UNAVAILABLE
                })
              )
            )
          )
      )
    )
  );

  // a second send while the first is unanswered is ignored; the button is disabled as well
  submitBulkBatch$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.submitBulkBatch),
      exhaustMap(({ submission }) =>
        this.bulkResultingService.submitBatch(submission).pipe(
          map(batchSubmitted => BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })),
          catchError((error: unknown) =>
            of(BulkResultingActions.submitBulkBatchFailure({ error: toSubmitError(error) }))
          )
        )
      )
    )
  );

  // the results are shared in the background, so the user moves on straight away (CRA-399)
  navigateOnBatchSubmitted$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(BulkResultingActions.submitBulkBatchSuccess),
        tap(() => this.router.navigate([BULK_RESULTING_SUBMITTED_PATH]))
      ),
    { dispatch: false }
  );

  constructor(
    private actions$: Actions,
    private bulkResultingService: BulkResultingService,
    private notepadParserService: NotepadParserService,
    private router: Router
  ) {}
}
