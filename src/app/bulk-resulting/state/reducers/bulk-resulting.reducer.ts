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
  on(
    BulkResultingActions.searchBulkResulting,
    (state, { filterOptions, resetSelection }): BulkResultingState => ({
      ...state,
      // a page change only moves to the new page once it has loaded
      filterOptions: resetSelection ?? true ? filterOptions : state.filterOptions,
      searchError: null
    })
  ),
  on(
    BulkResultingActions.searchBulkResultingSuccess,
    (state, { result, filterOptions, resetSelection }): BulkResultingState => {
      const resetting = resetSelection ?? true;
      return {
        ...state,
        filterOptions: filterOptions ?? state.filterOptions,
        hearings: result.hearings,
        totalPages: result.totalPages,
        totalMatched: result.totalMatched,
        displayedCount: result.displayedCount,
        inFlightCount: result.inFlightCount,
        selectedHearingIds: resetting ? [] : state.selectedHearingIds,
        hearingsById: resetting
          ? toHearingsById(result.hearings)
          : { ...state.hearingsById, ...toHearingsById(result.hearings) },
        hasSearched: true,
        searchError: null
      };
    }
  ),
  on(
    BulkResultingActions.searchBulkResultingFailure,
    (state, { error, resetSelection }): BulkResultingState => {
      if (!(resetSelection ?? true)) {
        // a failed page change leaves the page on screen so the user can try again
        return { ...state, searchError: error };
      }
      return {
        ...state,
        hearings: [],
        totalPages: 0,
        totalMatched: 0,
        displayedCount: 0,
        selectedHearingIds: [],
        hearingsById: {},
        hasSearched: false,
        searchError: error
      };
    }
  ),
  on(
    BulkResultingActions.resetBulkResulting,
    // the user's cases are still being shared, so the banner stays
    (state): BulkResultingState => ({ ...initialState, inFlightCount: state.inFlightCount })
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
