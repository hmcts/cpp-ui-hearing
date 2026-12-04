import { createSelector } from '@ngrx/store';
import { DraftResultPrompt, PromptChoice } from '../../../results/results.interfaces';
import { BulkResultingFeatureState } from '../bulk-resulting.state';
import { BulkResultingHearing, BulkResultingVM, DEFAULT_MAX_BATCH_SIZE } from '../../model';
import { groupHearingsIntoSections, toSearchErrorMessage } from '../../utils/bulk-resulting.helper';

export const getBulkResultingState = (state: BulkResultingFeatureState) => state.bulkResulting;

export const getBulkResultingFilters = createSelector(
  getBulkResultingState,
  state => state?.filterOptions
);

export const getHearings = createSelector(getBulkResultingState, state => state?.hearings ?? []);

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
  (hearingsById, selectedHearingIds) =>
    selectedHearingIds
      .map(hearingId => hearingsById[hearingId])
      .filter((hearing): hearing is BulkResultingHearing => !!hearing)
);

export const getAllHearingsSelected = createSelector(
  getHearings,
  getSelectedHearingIds,
  (hearings, selectedHearingIds) =>
    hearings.length > 0 && hearings.every(hearing => selectedHearingIds.includes(hearing.id))
);

export const getParsedActionResult = createSelector(
  getBulkResultingState,
  state => state?.parsedActionResult ?? null
);

export const getParseActionError = createSelector(
  getBulkResultingState,
  state => state?.parseActionError ?? null
);

export interface ParsedActionPrompts {
  promptChoices: PromptChoice[];
  resultPrompts: DraftResultPrompt[];
}

export const getParsedActionPrompts = createSelector(
  getParsedActionResult,
  (parsedResult): ParsedActionPrompts =>
    parsedResult && 'resultDefinitionId' in parsedResult
      ? {
          promptChoices: parsedResult.promptChoices,
          resultPrompts: parsedResult.resolvedResultPrompts
        }
      : { promptChoices: [], resultPrompts: [] }
);

// kept apart from the VM so the sections keep their identity when only the selection changes
export const getSections = createSelector(getHearings, groupHearingsIntoSections);

export const getBulkResultingVM = createSelector(
  getSections,
  getSelection,
  getHasSearched,
  getTotalPages,
  getTotalMatched,
  getDisplayedCount,
  getInFlightCount,
  getSearchErrorMessage,
  (
    sections,
    { selectedHearingIds, maxBatchSize },
    hasSearched,
    totalPages,
    totalMatched,
    displayedCount,
    inFlightCount,
    searchErrorMessage
  ): BulkResultingVM => ({
    sections,
    totalNumber: displayedCount,
    totalMatched,
    totalPages,
    inFlightCount,
    selectedHearingIds,
    maxBatchSize,
    hasSearched,
    searchErrorMessage
  })
);
