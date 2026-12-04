import { createAction, props } from '@ngrx/store';
import { ParsedResult } from '../../../results/results.interfaces';
import {
  BulkResultingActionCode,
  BulkResultingFilters,
  BulkResultingSearchError,
  BulkResultingSearchResult
} from '../../model';

export const searchBulkResulting = createAction(
  '[Bulk Resulting] Search',
  props<{ filterOptions: BulkResultingFilters; resetSelection?: boolean }>()
);

export const searchBulkResultingSuccess = createAction(
  '[Bulk Resulting] Search Success',
  props<{
    result: BulkResultingSearchResult;
    filterOptions?: BulkResultingFilters;
    resetSelection?: boolean;
  }>()
);

export const searchBulkResultingFailure = createAction(
  '[Bulk Resulting] Search Failure',
  props<{ error: BulkResultingSearchError; resetSelection?: boolean }>()
);

export const resetBulkResulting = createAction('[Bulk Resulting] Reset');

export const setHearingsSelection = createAction(
  '[Bulk Resulting] Set Hearings Selection',
  props<{ hearingIds: string[]; selected: boolean }>()
);

export const loadBulkResultingConfig = createAction('[Bulk Resulting] Load Config');

export const loadBulkResultingConfigSuccess = createAction(
  '[Bulk Resulting] Load Config Success',
  props<{ maxBatchSize: number }>()
);

export const loadBulkResultingConfigFailure = createAction('[Bulk Resulting] Load Config Failure');

export const parseActionCode = createAction(
  '[Bulk Resulting] Parse Action Code',
  props<{ actionCode: BulkResultingActionCode }>()
);

export const parseActionCodeSuccess = createAction(
  '[Bulk Resulting] Parse Action Code Success',
  props<{ parsedResult: ParsedResult }>()
);

export const parseActionCodeFailure = createAction(
  '[Bulk Resulting] Parse Action Code Failure',
  props<{ error: string }>()
);
