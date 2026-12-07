import { createSelector } from '@ngrx/store';
import { BulkResultEnforcementFeatureState } from '../bulk-result-enforcement.state';
import { BulkResultEnforcementHearing } from '../../model';
import { groupHearingsIntoSections } from '../../utils/bulk-result-enforcement.helper';

export const getBulkResultEnforcementState = (state: BulkResultEnforcementFeatureState) =>
  state.bulkResultEnforcement;

export const getBulkResultEnforcementFilters = createSelector(
  getBulkResultEnforcementState,
  state => state?.filterOptions
);

export const getHearings = createSelector(
  getBulkResultEnforcementState,
  state => state?.hearings ?? []
);

export const getSelectedHearingIds = createSelector(
  getBulkResultEnforcementState,
  state => state?.selectedHearingIds ?? []
);

export const getHearingsById = createSelector(
  getBulkResultEnforcementState,
  state => state?.hearingsById ?? {}
);

export const getHasSearched = createSelector(
  getBulkResultEnforcementState,
  state => state?.hasSearched ?? false
);

export const getTotalPages = createSelector(
  getBulkResultEnforcementState,
  state => state?.totalPages ?? 0
);

export const getTotalMatched = createSelector(
  getBulkResultEnforcementState,
  state => state?.totalMatched ?? 0
);

export const getSelectedHearings = createSelector(
  getHearingsById,
  getSelectedHearingIds,
  (hearingsById, selectedHearingIds) =>
    selectedHearingIds
      .map(hearingId => hearingsById[hearingId])
      .filter((hearing): hearing is BulkResultEnforcementHearing => !!hearing)
);

export const getAllHearingsSelected = createSelector(
  getHearings,
  getSelectedHearingIds,
  (hearings, selectedHearingIds) =>
    hearings.length > 0 && hearings.every(hearing => selectedHearingIds.includes(hearing.id))
);

export const getBulkResultEnforcementVM = createSelector(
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
