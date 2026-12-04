import { Action, createReducer, on } from '@ngrx/store';
import {
  BulkPendingBatch,
  BulkResultEntry,
  BulkResultingState,
  DEFAULT_BULK_ATTENDANCE_TYPE
} from '../../model';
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
    (state, { filterOptions, resetSelection }): BulkResultingState =>
      resetSelection ?? true
        ? {
            // the rows on screen, and anything chosen from them, are for the earlier filters,
            // so they go at once and nothing can be selected until the new search answers
            ...state,
            ...withoutSearch(),
            filterOptions,
            hasSearched: false,
            replacingSearch: true,
            searchError: null,
            pendingSearch: { filterOptions, resetSelection }
          }
        : // a page change only moves to the new page once it has loaded
          { ...state, searchError: null, pendingSearch: { filterOptions, resetSelection } }
  ),
  on(
    BulkResultingActions.searchBulkResultingSuccess,
    (state, { result, filterOptions, resetSelection }): BulkResultingState => {
      // a page answer that took the place of a search for new filters starts afresh as well
      const resetting = (resetSelection ?? true) || state.replacingSearch;
      return {
        ...state,
        ...(resetting ? withoutSearch() : {}),
        filterOptions: filterOptions ?? state.filterOptions,
        hearings: result.hearings,
        totalPages: result.totalPages,
        totalMatched: result.totalMatched,
        displayedCount: result.displayedCount,
        inFlightCount: result.inFlightCount,
        hearingsById: resetting
          ? toHearingsById(result.hearings)
          : { ...state.hearingsById, ...toHearingsById(result.hearings) },
        hasSearched: true,
        replacingSearch: false,
        searchError: null,
        pendingSearch: null
      };
    }
  ),
  on(
    BulkResultingActions.searchBulkResultingFailure,
    (state, { error, resetSelection }): BulkResultingState => {
      if (!(resetSelection ?? true) && !state.replacingSearch) {
        // a failed page change leaves the page on screen so the user can try again
        return { ...state, searchError: error, pendingSearch: null };
      }
      return {
        ...state,
        ...withoutSearch(),
        hasSearched: false,
        replacingSearch: false,
        searchError: error,
        pendingSearch: null
      };
    }
  ),
  on(
    BulkResultingActions.resetBulkResulting,
    // the user's cases are still being shared, so the banner stays; the cap is the service's;
    // a batch still unanswered is kept so its answer is counted when it comes
    (state): BulkResultingState => ({
      ...initialState,
      inFlightCount: state.inFlightCount,
      maxBatchSize: state.maxBatchSize,
      pendingBatch: state.pendingBatch
    })
  ),
  on(
    BulkResultingActions.loadBulkResultingConfigSuccess,
    // a lower cap can arrive after cases were selected; the service refuses a batch above it.
    // A batch already sent is left as it is: the service answers for it.
    (state, { maxBatchSize }): BulkResultingState => ({
      ...state,
      maxBatchSize,
      selectedHearingIds:
        state.selectedHearingIds.length > maxBatchSize && !isSubmitting(state)
          ? state.selectedHearingIds.slice(0, maxBatchSize)
          : state.selectedHearingIds
    })
  ),
  on(
    BulkResultingActions.setHearingsSelection,
    (state, { hearingIds, selected }): BulkResultingState =>
      isSubmitting(state) || state.replacingSearch
        ? state
        : {
            ...state,
            selectedHearingIds: updateHearingsSelection(
              state.selectedHearingIds,
              hearingIds,
              selected,
              state.maxBatchSize
            )
          }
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
    (state, { resultId, resultDefinition }): BulkResultingState =>
      isSubmitting(state)
        ? state
        : {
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
          }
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
      lockedWhileSubmitting(state, resultId, result =>
        result.parsedResult ? { ...result, status: 'saved', resultPrompts } : result
      )
  ),
  on(
    BulkResultingActions.editBulkResult,
    (state, { resultId }): BulkResultingState =>
      lockedWhileSubmitting(state, resultId, result =>
        result.status === 'saved' && (result.parsedResult?.promptChoices ?? []).length > 0
          ? { ...result, status: 'unsaved' }
          : result
      )
  ),
  on(
    BulkResultingActions.deleteBulkResult,
    (state, { resultId }): BulkResultingState =>
      isSubmitting(state)
        ? state
        : { ...state, results: state.results.filter(result => result.id !== resultId) }
  ),
  on(
    BulkResultingActions.setBulkAttendanceType,
    (state, { attendanceType }): BulkResultingState =>
      isSubmitting(state) ? state : { ...state, attendanceType }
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
    // what is sent is kept with the results it was built from, so the answer is applied to it;
    // a second send while one is unanswered is not made (see submitBulkBatch$)
    (state, { submission }): BulkResultingState =>
      state.pendingBatch
        ? state
        : {
            ...state,
            submitStatus: 'submitting',
            submitError: null,
            pendingBatch: {
              submission,
              results: state.results.map(({ shortCode, label }) => ({ shortCode, label }))
            }
          }
  ),
  on(
    BulkResultingActions.submitBulkBatchSuccess,
    (state, { batchSubmitted }): BulkResultingState => {
      const pendingBatch = state.pendingBatch;
      if (!pendingBatch) {
        return { ...state, inFlightCount: state.inFlightCount + batchSubmitted.takenCount };
      }
      const submittedHearingIds = pendingBatch.submission.hearingIds ?? [];
      const answered: BulkResultingState = {
        ...state,
        ...withoutSubmittedHearings(state, submittedHearingIds, batchSubmitted.takenCount),
        pendingBatch: null
      };
      if (!isJourneyOf(state, pendingBatch)) {
        // the user has started a new search since, so what they have chosen there stays,
        // except the cases this batch took: that search can have answered before the service
        // took them, and they have now left it, so they cannot be resulted again
        const submittedIds = new Set(submittedHearingIds);
        const selectedHearingIds = state.selectedHearingIds.filter(id => !submittedIds.has(id));
        return selectedHearingIds.length === state.selectedHearingIds.length
          ? answered
          : clearSubmission({ ...answered, selectedHearingIds });
      }
      // the batch is the service's now, so the journey is cleared: going back cannot send it
      // again, and the next search starts with nothing selected, from the first page (the
      // submitted cases have left the search, so a later page may now be empty)
      return {
        ...answered,
        filterOptions: { ...state.filterOptions, pageNumber: 1 },
        selectedHearingIds: [],
        results: [],
        attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE,
        bulkId: null,
        submitStatus: 'submitted',
        submitError: null,
        batchSubmitted,
        submittedResults: pendingBatch.results
      };
    }
  ),
  on(BulkResultingActions.submitBulkBatchFailure, (state, { error }): BulkResultingState => {
    if (state.pendingBatch && !isJourneyOf(state, state.pendingBatch)) {
      // the refusal is for cases the user has moved on from
      return { ...state, pendingBatch: null };
    }
    return {
      ...state,
      pendingBatch: null,
      submitStatus: 'failed',
      submitError: error,
      // a 409 is the service's recorded answer for this bulkId (another submission, or a
      // batch it refused because nothing was taken), so the next send needs a new one
      bulkId:
        error.status === 409 &&
        (error.code === 'BULK_ID_REUSED' || error.code === 'NO_HEARINGS_TAKEN')
          ? null
          : state.bulkId
    };
  }),
  on(
    BulkResultingActions.resultMoreCases,
    // the filters and the last search stay, so the search screen can run it again and show
    // the cases still being shared; nothing of the earlier bulk result is carried over
    (state): BulkResultingState => ({
      ...state,
      // the submitted cases have left the search, so a later page may now be empty
      filterOptions: { ...state.filterOptions, pageNumber: 1 },
      selectedHearingIds: [],
      results: [],
      attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE,
      bulkId: null,
      submitStatus: 'idle',
      submitError: null,
      batchSubmitted: null,
      submittedResults: []
    })
  )
);

/**
 * Every submitted case is now in flight in some batch (this one, or another that already had
 * it), so the service's search leaves them out. They are taken out of the kept search at once,
 * so the search screen does not offer them again before its refresh returns, or if it fails;
 * the refresh then replaces the counts with the service's.
 */
function withoutSubmittedHearings(
  state: BulkResultingState,
  submittedHearingIds: string[],
  takenCount: number
): Pick<
  BulkResultingState,
  'hearings' | 'hearingsById' | 'displayedCount' | 'totalMatched' | 'inFlightCount'
> {
  const submittedIds = new Set(submittedHearingIds);
  const hearings = state.hearings.filter(hearing => !submittedIds.has(hearing.id));
  const hearingsById = { ...state.hearingsById };
  submittedIds.forEach(id => delete hearingsById[id]);
  return {
    hearings,
    hearingsById,
    displayedCount: Math.max(0, state.displayedCount - (state.hearings.length - hearings.length)),
    totalMatched: Math.max(0, state.totalMatched - submittedIds.size),
    inFlightCount: state.inFlightCount + takenCount
  };
}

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
  // a batch still unanswered keeps its pendingBatch, and its answer is applied to that alone
  return { ...state, bulkId: null, submitError: null, submitStatus: 'idle' };
}

// the batch was sent and is unanswered, so what it was built from cannot be changed
function isSubmitting(state: BulkResultingState): boolean {
  return state.submitStatus === 'submitting';
}

// the journey on screen is still the one the batch was sent from
function isJourneyOf(state: BulkResultingState, pendingBatch: BulkPendingBatch): boolean {
  return isSubmitting(state) && state.bulkId === pendingBatch.submission.bulkId;
}

// the search and everything chosen from it, as before any search
function withoutSearch(): Pick<
  BulkResultingState,
  | 'hearings'
  | 'hearingsById'
  | 'totalPages'
  | 'totalMatched'
  | 'displayedCount'
  | 'selectedHearingIds'
  | 'results'
  | 'resultDefinitions'
  | 'resultDefinitionsStatus'
  | 'resultDefinitionsDate'
  | 'attendanceType'
> {
  return {
    hearings: [],
    hearingsById: {},
    totalPages: 0,
    totalMatched: 0,
    displayedCount: 0,
    selectedHearingIds: [],
    // a new search starts a new bulk result; the results were for the earlier hearings
    results: [],
    resultDefinitions: [],
    resultDefinitionsStatus: 'idle',
    resultDefinitionsDate: null,
    attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE
  };
}

function lockedWhileSubmitting(
  state: BulkResultingState,
  resultId: string,
  update: (result: BulkResultEntry) => BulkResultEntry
): BulkResultingState {
  return isSubmitting(state) ? state : updateResult(state, resultId, update);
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
