import { computed } from '@angular/core';
import { signalStore, withComputed } from '@ngrx/signals';
import { BulkResultEnforcementHearing, BulkResultEnforcementVM } from '../model';
import { groupHearingsIntoSections } from '../utils/bulk-result-enforcement.helper';
import { withBulkResultEnforcementSearch } from './bulk-result-enforcement-search.store';
import { withBulkResultEnforcementBusinessTypes } from './bulk-result-enforcement-business-types.store';
import { withBulkResultEnforcementResultDefinitions } from './bulk-result-enforcement-result-definitions.store';

function resolveHearingsBusinessTypeDescription(
  hearings: BulkResultEnforcementHearing[],
  businessTypeDescriptionsByCode: Record<string, string>
): BulkResultEnforcementHearing[] {
  return hearings.map(hearing => ({
    ...hearing,
    businessType: businessTypeDescriptionsByCode[hearing.businessType] ?? hearing.businessType
  }));
}

export const BulkResultEnforcementStore = signalStore(
  withBulkResultEnforcementSearch(),
  withBulkResultEnforcementBusinessTypes(),
  withBulkResultEnforcementResultDefinitions(),
  withComputed(store => ({
    hearingsWithBusinessTypeDescription: computed(() =>
      resolveHearingsBusinessTypeDescription(
        store.hearings(),
        store.businessTypeDescriptionsByCode()
      )
    ),
    selectedHearingsWithBusinessTypeDescription: computed(() =>
      resolveHearingsBusinessTypeDescription(
        store.selectedHearings(),
        store.businessTypeDescriptionsByCode()
      )
    )
  })),
  withComputed(store => ({
    vm: computed(
      (): BulkResultEnforcementVM => ({
        sections: groupHearingsIntoSections(store.hearingsWithBusinessTypeDescription()),
        totalNumber: store.displayedCount(),
        totalMatched: store.totalMatched(),
        totalPages: store.totalPages(),
        pageSize: store.pageSize(),
        selectedHearingIds: store.selectedHearingIds(),
        hasSearched: store.hasSearched(),
        inFlightCount: store.inFlightCount()
      })
    )
  }))
);
