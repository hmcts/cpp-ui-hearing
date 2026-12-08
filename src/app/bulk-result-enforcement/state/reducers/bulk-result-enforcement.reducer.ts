import { Action, createReducer, on } from '@ngrx/store';
import { BulkResultEnforcementState } from '../../model';
import { initialState } from '../bulk-result-enforcement.state';
import { BulkResultEnforcementActions } from '../actions';
import {
  toHearingsById,
  updateHearingsSelection
} from '../../utils/bulk-result-enforcement.helper';

export function bulkResultEnforcementFeatureReducer(
  state: BulkResultEnforcementState | undefined,
  action: Action
) {
  return bulkResultEnforcementReducer(state, action);
}

export const bulkResultEnforcementReducer = createReducer(
  initialState,
  on(BulkResultEnforcementActions.searchBulkResultEnforcement, (state, { filterOptions }) => ({
    ...state,
    filterOptions
  })),
  on(
    BulkResultEnforcementActions.searchBulkResultEnforcementSuccess,
    (state, { hearings, totalPages, totalMatched, resetSelection }) => ({
      ...state,
      hearings,
      totalPages: totalPages ?? 0,
      totalMatched: totalMatched ?? 0,
      selectedHearingIds: resetSelection ?? true ? [] : state.selectedHearingIds,
      hearingsById:
        resetSelection ?? true
          ? toHearingsById(hearings)
          : { ...state.hearingsById, ...toHearingsById(hearings) },
      hasSearched: true
    })
  ),
  on(BulkResultEnforcementActions.setHearingsSelection, (state, { hearingIds, selected }) => ({
    ...state,
    selectedHearingIds: updateHearingsSelection(state.selectedHearingIds, hearingIds, selected)
  })),
  on(
    BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess,
    (state, { businessTypes }) => ({
      ...state,
      businessTypes
    })
  )
);
