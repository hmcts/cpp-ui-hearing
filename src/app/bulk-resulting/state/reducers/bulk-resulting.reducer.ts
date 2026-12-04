import { Action, createReducer, on } from '@ngrx/store';
import { BulkResultEntry, BulkResultingState } from '../../model';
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
        // a new search starts a new bulk result; the results were for the earlier hearings
        results: resetting ? [] : state.results,
        resultDefinitions: resetting ? [] : state.resultDefinitions,
        resultDefinitionsStatus: resetting ? 'idle' : state.resultDefinitionsStatus,
        resultDefinitionsDate: resetting ? null : state.resultDefinitionsDate,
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
        results: [],
        resultDefinitions: [],
        resultDefinitionsStatus: 'idle',
        resultDefinitionsDate: null,
        hearingsById: {},
        hasSearched: false,
        searchError: error
      };
    }
  ),
  on(
    BulkResultingActions.resetBulkResulting,
    // the user's cases are still being shared, so the banner stays; the cap is the service's
    (state): BulkResultingState => ({
      ...initialState,
      inFlightCount: state.inFlightCount,
      maxBatchSize: state.maxBatchSize
    })
  ),
  on(
    BulkResultingActions.loadBulkResultingConfigSuccess,
    // a lower cap can arrive after cases were selected; the service refuses a batch above it
    (state, { maxBatchSize }): BulkResultingState => ({
      ...state,
      maxBatchSize,
      selectedHearingIds:
        state.selectedHearingIds.length > maxBatchSize
          ? state.selectedHearingIds.slice(0, maxBatchSize)
          : state.selectedHearingIds
    })
  ),
  on(
    BulkResultingActions.setHearingsSelection,
    (state, { hearingIds, selected }): BulkResultingState => ({
      ...state,
      selectedHearingIds: updateHearingsSelection(
        state.selectedHearingIds,
        hearingIds,
        selected,
        state.maxBatchSize
      )
    })
  ),
  on(
    BulkResultingActions.loadBulkResultDefinitions,
    (state, { hearingDate }): BulkResultingState => ({
      ...state,
      resultDefinitions: [],
      resultDefinitionsStatus: 'loading',
      resultDefinitionsDate: hearingDate
    })
  ),
  on(
    BulkResultingActions.loadBulkResultDefinitionsSuccess,
    (state, { resultDefinitions }): BulkResultingState => ({
      ...state,
      resultDefinitions,
      resultDefinitionsStatus: 'loaded'
    })
  ),
  on(
    BulkResultingActions.loadBulkResultDefinitionsFailure,
    (state): BulkResultingState => ({
      ...state,
      resultDefinitions: [],
      resultDefinitionsStatus: 'failed'
    })
  ),
  on(
    BulkResultingActions.addBulkResult,
    (state, { resultId, resultDefinition }): BulkResultingState => ({
      ...state,
      results: [
        ...state.results,
        {
          id: resultId,
          shortCode: resultDefinition.shortCode,
          label: resultDefinition.label,
          status: 'loading',
          parsedResult: null,
          resultPrompts: [],
          errorMessage: null
        }
      ]
    })
  ),
  on(
    BulkResultingActions.parseBulkResultSuccess,
    (state, { resultId, parsedResult }): BulkResultingState =>
      updateResult(state, resultId, result => ({
        ...result,
        label: parsedResult.label ?? result.label,
        // a result without prompts has nothing to enter, so it is ready as it is
        status: (parsedResult.promptChoices ?? []).length > 0 ? 'unsaved' : 'saved',
        parsedResult,
        resultPrompts: parsedResult.resolvedResultPrompts ?? [],
        errorMessage: null
      }))
  ),
  on(
    BulkResultingActions.parseBulkResultFailure,
    (state, { resultId, errorMessage }): BulkResultingState =>
      updateResult(state, resultId, result => ({
        ...result,
        status: 'failed',
        parsedResult: null,
        resultPrompts: [],
        errorMessage
      }))
  ),
  on(
    BulkResultingActions.saveBulkResultPrompts,
    (state, { resultId, resultPrompts }): BulkResultingState =>
      updateResult(state, resultId, result =>
        result.parsedResult ? { ...result, status: 'saved', resultPrompts } : result
      )
  ),
  on(
    BulkResultingActions.editBulkResult,
    (state, { resultId }): BulkResultingState =>
      updateResult(state, resultId, result =>
        result.status === 'saved' && (result.parsedResult?.promptChoices ?? []).length > 0
          ? { ...result, status: 'unsaved' }
          : result
      )
  ),
  on(
    BulkResultingActions.deleteBulkResult,
    (state, { resultId }): BulkResultingState => ({
      ...state,
      results: state.results.filter(result => result.id !== resultId)
    })
  )
);

// a result deleted while its prompts were loading is left deleted
function updateResult(
  state: BulkResultingState,
  resultId: string,
  update: (result: BulkResultEntry) => BulkResultEntry
): BulkResultingState {
  if (!state.results.some(result => result.id === resultId)) {
    return state;
  }
  return {
    ...state,
    results: state.results.map(result => (result.id === resultId ? update(result) : result))
  };
}
