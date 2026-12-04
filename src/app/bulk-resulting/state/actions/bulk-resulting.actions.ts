import { createAction, props } from '@ngrx/store';
import { DraftResultPrompt, ResolvedParsedResult } from '../../../results/results.interfaces';
import {
  BulkResultDefinition,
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

export const loadBulkResultDefinitions = createAction(
  '[Bulk Resulting] Load Result Definitions',
  props<{ hearingDate: string }>()
);

export const loadBulkResultDefinitionsSuccess = createAction(
  '[Bulk Resulting] Load Result Definitions Success',
  props<{ resultDefinitions: BulkResultDefinition[] }>()
);

export const loadBulkResultDefinitionsFailure = createAction(
  '[Bulk Resulting] Load Result Definitions Failure'
);

// adds a result and reads its prompts for the hearing date
export const addBulkResult = createAction(
  '[Bulk Resulting] Add Result',
  props<{ resultId: string; resultDefinition: BulkResultDefinition; orderedDate: string }>()
);

export const parseBulkResultSuccess = createAction(
  '[Bulk Resulting] Parse Result Success',
  props<{ resultId: string; parsedResult: ResolvedParsedResult }>()
);

export const parseBulkResultFailure = createAction(
  '[Bulk Resulting] Parse Result Failure',
  props<{ resultId: string; errorMessage: string }>()
);

export const saveBulkResultPrompts = createAction(
  '[Bulk Resulting] Save Result Prompts',
  props<{ resultId: string; resultPrompts: DraftResultPrompt[] }>()
);

export const editBulkResult = createAction(
  '[Bulk Resulting] Edit Result',
  props<{ resultId: string }>()
);

export const deleteBulkResult = createAction(
  '[Bulk Resulting] Delete Result',
  props<{ resultId: string }>()
);
