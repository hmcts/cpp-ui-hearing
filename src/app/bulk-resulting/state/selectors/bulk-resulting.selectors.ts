import { createSelector } from '@ngrx/store';
import { DraftResultPrompt, PromptChoice } from '../../../results/results.interfaces';
import { BulkResultingFeatureState } from '../bulk-resulting.state';
import { BulkResultingHearing } from '../../model';
import { groupHearingsIntoSections } from '../../utils/bulk-resulting.helper';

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

export const getBulkResultingVM = createSelector(
  getHearings,
  getSelectedHearingIds,
  getHasSearched,
  getTotalPages,
  getTotalMatched,
  (hearings, selectedHearingIds, hasSearched, totalPages, totalMatched) => ({
    sections: groupHearingsIntoSections(hearings),
    totalNumber: hearings.length,
    totalMatched,
    totalPages,
    selectedHearingIds,
    hasSearched
  })
);
