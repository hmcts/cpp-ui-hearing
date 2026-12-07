import { createAction, props } from '@ngrx/store';
import { BulkResultEnforcementFilters, BulkResultEnforcementHearing } from '../../model';

export const searchBulkResultEnforcement = createAction(
  '[Bulk Result Enforcement] Search',
  props<{ filterOptions: BulkResultEnforcementFilters; resetSelection?: boolean }>()
);

export const searchBulkResultEnforcementSuccess = createAction(
  '[Bulk Result Enforcement] Search Success',
  props<{
    hearings: BulkResultEnforcementHearing[];
    totalPages?: number;
    totalMatched?: number;
    resetSelection?: boolean;
  }>()
);

export const setHearingsSelection = createAction(
  '[Bulk Result Enforcement] Set Hearings Selection',
  props<{ hearingIds: string[]; selected: boolean }>()
);
