import { createSelector } from '@ngrx/store';
import { SelectOption } from '@cpp/pdk';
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

export const getBulkResultEnforcementBusinessTypes = createSelector(
  getBulkResultEnforcementState,
  state => state?.businessTypes ?? []
);

export const getBulkResultEnforcementBusinessTypeOptions = createSelector(
  getBulkResultEnforcementBusinessTypes,
  (businessTypes): SelectOption<string>[] =>
    [...businessTypes]
      .sort((a, b) => a.seqNum - b.seqNum)
      .map(({ typeCode, typeDescription }) => ({ value: typeCode, label: typeDescription }))
);

export const getBulkResultEnforcementBusinessTypeDescriptionsByCode = createSelector(
  getBulkResultEnforcementBusinessTypes,
  (businessTypes): Record<string, string> =>
    businessTypes.reduce<Record<string, string>>(
      (descriptionsByCode, { typeCode, typeDescription }) => {
        descriptionsByCode[typeCode] = typeDescription;
        return descriptionsByCode;
      },
      {}
    )
);

function resolveHearingsBusinessTypeDescription(
  hearings: BulkResultEnforcementHearing[],
  businessTypeDescriptionsByCode: Record<string, string>
): BulkResultEnforcementHearing[] {
  return hearings.map(hearing => ({
    ...hearing,
    businessType: businessTypeDescriptionsByCode[hearing.businessType] ?? hearing.businessType
  }));
}

export const getHearingsWithBusinessTypeDescription = createSelector(
  getHearings,
  getBulkResultEnforcementBusinessTypeDescriptionsByCode,
  resolveHearingsBusinessTypeDescription
);

export const getSelectedHearingsWithBusinessTypeDescription = createSelector(
  getSelectedHearings,
  getBulkResultEnforcementBusinessTypeDescriptionsByCode,
  resolveHearingsBusinessTypeDescription
);

export const getBulkResultEnforcementVM = createSelector(
  getHearingsWithBusinessTypeDescription,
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
