import { Action, createReducer, on } from '@ngrx/store';
import { BulkResultingState } from '../../model';
import { initialState } from '../bulk-resulting.state';
import { BulkResultingActions } from '../actions';
import { toHearingsById, updateHearingsSelection } from '../../utils/bulk-resulting.helper';

export function bulkResultingFeatureReducer(state: BulkResultingState | undefined, action: Action) {
  return bulkResultingReducer(state, action);
}

export const bulkResultingReducer = createReducer(
  initialState,
  on(BulkResultingActions.searchBulkResulting, (state, { filterOptions }) => ({
    ...state,
    filterOptions
  })),
  on(
    BulkResultingActions.searchBulkResultingSuccess,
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
  on(BulkResultingActions.setHearingsSelection, (state, { hearingIds, selected }) => ({
    ...state,
    selectedHearingIds: updateHearingsSelection(state.selectedHearingIds, hearingIds, selected)
  })),
  on(
    BulkResultingActions.parseActionCode,
    (state): BulkResultingState => ({
      ...state,
      parsedActionResult: null,
      parseActionError: null
    })
  ),
  on(
    BulkResultingActions.parseActionCodeSuccess,
    (state, { parsedResult }): BulkResultingState => ({
      ...state,
      parsedActionResult: parsedResult
    })
  ),
  on(
    BulkResultingActions.parseActionCodeFailure,
    (state, { error }): BulkResultingState => ({
      ...state,
      parseActionError: error
    })
  )
);
