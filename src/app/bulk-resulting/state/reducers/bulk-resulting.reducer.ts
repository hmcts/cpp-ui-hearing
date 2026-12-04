import { Action, createReducer, on } from '@ngrx/store';
import { BulkResultEntry, BulkResultingState, DEFAULT_BULK_ATTENDANCE_TYPE } from '../../model';
import { initialState } from '../bulk-resulting.state';
import { BulkResultingActions } from '../actions';
import { toHearingsById, updateHearingsSelection } from '../../utils/bulk-resulting.helper';

export function bulkResultingFeatureReducer(state: BulkResultingState | undefined, action: Action) {
  return bulkResultingReducer(state, action);
}

const baseReducer = createReducer(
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
        attendanceType: resetting ? DEFAULT_BULK_ATTENDANCE_TYPE : state.attendanceType,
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
        attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE,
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
  ),
  on(
    BulkResultingActions.setBulkAttendanceType,
    (state, { attendanceType }): BulkResultingState => ({ ...state, attendanceType })
  ),
  on(
    BulkResultingActions.prepareBulkSubmission,
    // the bulkId is kept, so a resend after a 503 or a lost answer is settled as a replay
    (state, { bulkId }): BulkResultingState =>
      state.submitStatus === 'submitting'
        ? state
        : {
            ...state,
            bulkId: state.bulkId ?? bulkId,
            submitStatus: 'idle',
            submitError: null
          }
  ),
  on(
    BulkResultingActions.submitBulkBatch,
    (state): BulkResultingState => ({ ...state, submitStatus: 'submitting', submitError: null })
  ),
  on(
    BulkResultingActions.submitBulkBatchSuccess,
    // the batch is the service's now, so the journey is cleared: going back cannot send it
    // again, and the next search starts with nothing selected
    (state, { batchSubmitted }): BulkResultingState => ({
      ...state,
      selectedHearingIds: [],
      results: [],
      attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE,
      bulkId: null,
      submitStatus: 'submitted',
      submitError: null,
      batchSubmitted,
      submittedResults: state.results.map(({ shortCode, label }) => ({ shortCode, label }))
    })
  ),
  on(
    BulkResultingActions.submitBulkBatchFailure,
    (state, { error }): BulkResultingState => ({
      ...state,
      submitStatus: 'failed',
      submitError: error,
      // a 409 is the service's recorded answer for this bulkId (another submission, or a
      // batch it refused because nothing was taken), so the next send needs a new one
      bulkId:
        error.status === 409 &&
        (error.code === 'BULK_ID_REUSED' || error.code === 'NO_HEARINGS_TAKEN')
          ? null
          : state.bulkId
    })
  )
);

export function bulkResultingReducer(
  state: BulkResultingState | undefined,
  action: Action
): BulkResultingState {
  const nextState = baseReducer(state, action);
  // an accepted batch clears the journey itself and keeps its answer
  if (action.type === BulkResultingActions.submitBulkBatchSuccess.type) {
    return nextState;
  }
  return state && hasSubmissionChanged(state, nextState) ? clearSubmission(nextState) : nextState;
}

/**
 * A change to what would be submitted (the court, the date, the cases, the results or the
 * attendance) makes a new submission, so the bulkId is dropped and a new one is made on the
 * warning screen; an earlier refusal no longer applies either.
 */
function hasSubmissionChanged(state: BulkResultingState, nextState: BulkResultingState): boolean {
  return (
    state.filterOptions?.courtCentre?.id !== nextState.filterOptions?.courtCentre?.id ||
    state.filterOptions?.hearingDate !== nextState.filterOptions?.hearingDate ||
    !hasSameIds(state.selectedHearingIds ?? [], nextState.selectedHearingIds ?? []) ||
    state.results !== nextState.results ||
    state.attendanceType !== nextState.attendanceType
  );
}

function hasSameIds(ids: string[], otherIds: string[]): boolean {
  return ids.length === otherIds.length && ids.every((id, index) => id === otherIds[index]);
}

function clearSubmission(state: BulkResultingState): BulkResultingState {
  if (state.bulkId === null && state.submitError === null && state.submitStatus === 'idle') {
    return state;
  }
  return {
    ...state,
    bulkId: null,
    submitError: null,
    // an answer still to come is handled when it arrives
    submitStatus: state.submitStatus === 'submitting' ? 'submitting' : 'idle'
  };
}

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
