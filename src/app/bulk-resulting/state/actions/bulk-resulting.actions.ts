import { createAction, props } from '@ngrx/store';
import { ParsedResult } from '../../../results/results.interfaces';
import { BulkResultingActionCode, BulkResultingFilters, BulkResultingHearing } from '../../model';

export const searchBulkResulting = createAction(
  '[Bulk Resulting] Search',
  props<{ filterOptions: BulkResultingFilters; resetSelection?: boolean }>()
);

export const searchBulkResultingSuccess = createAction(
  '[Bulk Resulting] Search Success',
  props<{
    hearings: BulkResultingHearing[];
    totalPages?: number;
    totalMatched?: number;
    resetSelection?: boolean;
  }>()
);

export const setHearingsSelection = createAction(
  '[Bulk Resulting] Set Hearings Selection',
  props<{ hearingIds: string[]; selected: boolean }>()
);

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
