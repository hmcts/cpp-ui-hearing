import { createSelector } from '@ngrx/store';
import { ValidationError } from '@cpp/pdk';
import { BulkResultingFeatureState } from '../bulk-resulting.state';
import {
  BatchSubmission,
  BulkResultDefinitionsStatus,
  BulkResultEntry,
  BulkResultingHearing,
  BulkResultingVM,
  BulkResultsSubmittedVM,
  BulkSubmittedResult,
  BulkSubmitStatus,
  DEFAULT_BULK_ATTENDANCE_TYPE,
  DEFAULT_MAX_BATCH_SIZE,
  TemplateResultLine
} from '../../model';
import {
  groupHearingsIntoSections,
  toSearchErrorMessage,
  withBusinessTypeDescriptions
} from '../../utils/bulk-resulting.helper';
import { toTemplateResultLines } from '../../utils/bulk-result-template.helper';
import { toBatchSubmission, toSubmitErrorMessage } from '../../utils/bulk-result-submission.helper';

// the element the submit error summary links to
export const SUBMIT_BUTTON_ID = 'continueAndShareResultsButton';

export const getBulkResultingState = (state: BulkResultingFeatureState) => state.bulkResulting;

export const getBulkResultingFilters = createSelector(
  getBulkResultingState,
  state => state?.filterOptions
);

export const getHearings = createSelector(getBulkResultingState, state => state?.hearings ?? []);

// the rota business types loaded by RotaBusinessTypesGuard, as code -> description
export const getBusinessTypeDescriptions = createSelector(
  (state: BulkResultingFeatureState) => state?.referenceData?.rotaBusinessTypes,
  (rotaBusinessTypes): Record<string, string> =>
    (rotaBusinessTypes ?? []).reduce<Record<string, string>>(
      (descriptions, { typeCode, typeDescription }) => ({
        ...descriptions,
        [typeCode]: typeDescription
      }),
      {}
    )
);

export const getSelectedHearingIds = createSelector(
  getBulkResultingState,
  state => state?.selectedHearingIds ?? []
);

export const getMaxBatchSize = createSelector(
  getBulkResultingState,
  state => state?.maxBatchSize ?? DEFAULT_MAX_BATCH_SIZE
);

interface BulkResultingSelection {
  selectedHearingIds: string[];
  maxBatchSize: number;
}

const getSelection = createSelector(
  getSelectedHearingIds,
  getMaxBatchSize,
  (selectedHearingIds, maxBatchSize): BulkResultingSelection => ({
    selectedHearingIds,
    maxBatchSize
  })
);

export const getHearingsById = createSelector(
  getBulkResultingState,
  state => state?.hearingsById ?? {}
);

export const getHasSearched = createSelector(
  getBulkResultingState,
  state => state?.hasSearched ?? false
);

export const getIsReplacingSearch = createSelector(
  getBulkResultingState,
  state => state?.replacingSearch ?? false
);

export const getTotalPages = createSelector(getBulkResultingState, state => state?.totalPages ?? 0);

export const getTotalMatched = createSelector(
  getBulkResultingState,
  state => state?.totalMatched ?? 0
);

export const getDisplayedCount = createSelector(
  getBulkResultingState,
  state => state?.displayedCount ?? 0
);

export const getInFlightCount = createSelector(
  getBulkResultingState,
  state => state?.inFlightCount ?? 0
);

export const getSearchError = createSelector(
  getBulkResultingState,
  state => state?.searchError ?? null
);

export const getSearchErrorMessage = createSelector(getSearchError, toSearchErrorMessage);

export const getSelectedHearings = createSelector(
  getHearingsById,
  getSelectedHearingIds,
  getBusinessTypeDescriptions,
  (hearingsById, selectedHearingIds, businessTypeDescriptions) =>
    withBusinessTypeDescriptions(
      selectedHearingIds
        .map(hearingId => hearingsById[hearingId])
        .filter((hearing): hearing is BulkResultingHearing => !!hearing),
      businessTypeDescriptions
    )
);

export const getAllHearingsSelected = createSelector(
  getHearings,
  getSelectedHearingIds,
  (hearings, selectedHearingIds) =>
    hearings.length > 0 && hearings.every(hearing => selectedHearingIds.includes(hearing.id))
);

// every selected hearing is on the searched date, so results are read for that date
export const getSearchedHearingDate = createSelector(
  getBulkResultingFilters,
  filterOptions => filterOptions?.hearingDate ?? null
);

export const getBulkResultDefinitions = createSelector(
  getBulkResultingState,
  state => state?.resultDefinitions ?? []
);

export const getBulkResultDefinitionsStatus = createSelector(
  getBulkResultingState,
  (state): BulkResultDefinitionsStatus => state?.resultDefinitionsStatus ?? 'idle'
);

export const getBulkResultDefinitionsDate = createSelector(
  getBulkResultingState,
  state => state?.resultDefinitionsDate ?? null
);

// the definitions are read again only when they are not loaded, or are for another date
export const getShouldLoadBulkResultDefinitions = createSelector(
  getSearchedHearingDate,
  getBulkResultDefinitionsStatus,
  getBulkResultDefinitionsDate,
  (hearingDate, status, resultDefinitionsDate) =>
    !!hearingDate &&
    !((status === 'loaded' || status === 'loading') && resultDefinitionsDate === hearingDate)
);

export const getBulkResults = createSelector(
  getBulkResultingState,
  (state): BulkResultEntry[] => state?.results ?? []
);

// at least one result, and every result added has its details saved
export const getCanContinueWithResults = createSelector(
  getBulkResults,
  results => results.length > 0 && results.every(result => result.status === 'saved')
);

// kept apart from the VM so the sections keep their identity when only the selection changes
export const getSections = createSelector(
  getHearings,
  getBusinessTypeDescriptions,
  (hearings, businessTypeDescriptions) =>
    groupHearingsIntoSections(withBusinessTypeDescriptions(hearings, businessTypeDescriptions))
);

export const getBulkResultingVM = createSelector(
  getSections,
  getSelection,
  getHasSearched,
  getTotalPages,
  getTotalMatched,
  getDisplayedCount,
  getInFlightCount,
  getSearchErrorMessage,
  getIsReplacingSearch,
  (
    sections,
    { selectedHearingIds, maxBatchSize },
    hasSearched,
    totalPages,
    totalMatched,
    displayedCount,
    inFlightCount,
    searchErrorMessage,
    isSearching
  ): BulkResultingVM => ({
    sections,
    totalNumber: displayedCount,
    totalMatched,
    totalPages,
    inFlightCount,
    selectedHearingIds,
    maxBatchSize,
    hasSearched,
    isSearching,
    searchErrorMessage
  })
);

export const getBulkAttendanceType = createSelector(
  getBulkResultingState,
  state => state?.attendanceType ?? DEFAULT_BULK_ATTENDANCE_TYPE
);

export const getBulkId = createSelector(getBulkResultingState, state => state?.bulkId ?? null);

export const getSubmitStatus = createSelector(
  getBulkResultingState,
  (state): BulkSubmitStatus => state?.submitStatus ?? 'idle'
);

// a batch is sent and unanswered, whether for the cases on screen or for earlier ones, so
// another cannot be sent until it is answered
export const getIsSubmitting = createSelector(
  getBulkResultingState,
  state => state?.submitStatus === 'submitting' || !!state?.pendingBatch
);

/**
 * The batch for the journey on screen is sent and unanswered, so its cases, results and
 * attendance cannot be changed (the reducer ignores any change) until the service answers.
 * A batch left behind by a new search does not lock the new journey.
 */
export const getIsJourneySubmitting = createSelector(
  getBulkResultingState,
  state => state?.submitStatus === 'submitting'
);

export const getSubmitError = createSelector(
  getBulkResultingState,
  state => state?.submitError ?? null
);

export const getBatchSubmitted = createSelector(
  getBulkResultingState,
  state => state?.batchSubmitted ?? null
);

export const getSubmittedResults = createSelector(
  getBulkResultingState,
  (state): BulkSubmittedResult[] => state?.submittedResults ?? []
);

// Results submitted (CRA-399): null until the service has accepted a batch
export const getResultsSubmittedVM = createSelector(
  getBatchSubmitted,
  getSubmittedResults,
  (batchSubmitted, submittedResults): BulkResultsSubmittedVM | null =>
    batchSubmitted
      ? {
          takenCount: batchSubmitted.takenCount,
          resultLabels: submittedResults.map(result => result.label),
          notTakenCount: (batchSubmitted.notTakenHearingIds ?? []).length
        }
      : null
);

// the saved results as the template lines sent with the batch, in the order they were added
export const getBulkResultTemplate = createSelector(
  getBulkResults,
  (results): TemplateResultLine[] => toTemplateResultLines(results)
);

export const getBatchSubmission = createSelector(
  getBulkId,
  getBulkResultingFilters,
  getSelectedHearingIds,
  getBulkResultTemplate,
  getBulkAttendanceType,
  (bulkId, filterOptions, hearingIds, template, attendanceType): BatchSubmission | null =>
    toBatchSubmission(bulkId, filterOptions, hearingIds, template, attendanceType)
);

export const getSubmitErrors = createSelector(
  getSubmitError,
  getMaxBatchSize,
  getHearingsById,
  getBulkResultTemplate,
  (error, maxBatchSize, hearingsById, template): ValidationError[] => {
    const message = toSubmitErrorMessage(error, {
      maxBatchSize,
      defendantName: hearingId => hearingsById[hearingId]?.defendantName,
      template
    });
    return message ? [{ id: SUBMIT_BUTTON_ID, message }] : [];
  }
);
