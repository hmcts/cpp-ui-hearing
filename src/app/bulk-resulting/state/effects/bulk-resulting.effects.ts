import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { concatLatestFrom } from '@ngrx/operators';
import { Store } from '@ngrx/store';
import {
  catchError,
  exhaustMap,
  filter,
  map,
  mergeMap,
  switchMap,
  takeUntil,
  tap
} from 'rxjs/operators';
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
import {
  BULK_RESULT_HEARING_JURISDICTION,
  BulkResultingFilters,
  BulkResultingSearchRequest,
  BulkResultingSearchResult
} from '../../model';
import { ParsedResult } from '../../../results/results.interfaces';
import { toSubmitError } from '../../utils/bulk-result-submission.helper';
import {
  BULK_RESULTING_SEARCH_PATH,
  BULK_RESULTING_SUBMITTED_PATH
} from '../../bulk-resulting.paths';
import { BulkResultingFeatureState } from '../bulk-resulting.state';
import { getBatchSubmitted, getBulkResultingState } from '../selectors';

/**
 * The service answers a page past the last with no hearings but the real totals (cases
 * resulted since the page was shown have left the search), so the last page is read instead.
 */
const isPastLastPage = (
  filterOptions: BulkResultingFilters,
  result: BulkResultingSearchResult
): boolean =>
  result.hearings.length === 0 &&
  result.totalPages > 0 &&
  (filterOptions.pageNumber ?? 1) > result.totalPages;

const isInBulkResulting = (url: string): boolean =>
  url === BULK_RESULTING_SEARCH_PATH ||
  url.startsWith(`${BULK_RESULTING_SEARCH_PATH}/`) ||
  url.startsWith(`${BULK_RESULTING_SEARCH_PATH}?`);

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
            isPastLastPage(filterOptions, result)
              ? BulkResultingActions.searchBulkResulting({
                  filterOptions: { ...filterOptions, pageNumber: result.totalPages },
                  resetSelection
                })
              : BulkResultingActions.searchBulkResultingSuccess({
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

  /**
   * A search asked for before the service took a batch can answer with the cases it took,
   * so it is asked again and its earlier answer is dropped (switchMap). A search on screen
   * for a journey the user had moved on from is refreshed as well, so its counts are the
   * service's. An accepted journey is cleared, and its search runs again when the user
   * goes back to it.
   */
  refreshSearchOnBatchSubmitted$ = createEffect(() =>
    this.actions$.pipe(
      ofType(BulkResultingActions.submitBulkBatchSuccess),
      concatLatestFrom(() => this.store.select(getBulkResultingState)),
      map(([{ batchSubmitted }, state]) => {
        if (state?.pendingSearch) {
          return state.pendingSearch;
        }
        const movedOn = state?.batchSubmitted !== batchSubmitted;
        const filterOptions = state?.filterOptions;
        return movedOn &&
          state?.hasSearched &&
          filterOptions?.courtCentre &&
          filterOptions.hearingDate
          ? { filterOptions, resetSelection: false }
          : null;
      }),
      filter(
        (searchRequest): searchRequest is BulkResultingSearchRequest => searchRequest !== null
      ),
      map(searchRequest => BulkResultingActions.searchBulkResulting(searchRequest))
    )
  );

  /**
   * The results are shared in the background, so the user moves on straight away (CRA-399).
   * The answer is shown only when it was for the journey still in progress (the reducer then
   * keeps it), and the user has not left bulk resulting while it was coming.
   */
  navigateOnBatchSubmitted$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(BulkResultingActions.submitBulkBatchSuccess),
        concatLatestFrom(() => this.store.select(getBatchSubmitted)),
        filter(
          ([{ batchSubmitted }, kept]) =>
            kept === batchSubmitted && isInBulkResulting(this.router.url)
        ),
        tap(() => this.router.navigate([BULK_RESULTING_SUBMITTED_PATH]))
      ),
    { dispatch: false }
  );

  constructor(
    private actions$: Actions,
    private store: Store<BulkResultingFeatureState>,
    private bulkResultingService: BulkResultingService,
    private notepadParserService: NotepadParserService,
    private router: Router
  ) {}
}
