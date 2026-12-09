import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  withComputed,
  withMethods,
  withState
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { pipe, switchMap, tap } from 'rxjs';
import { BulkResultEnforcementFilters, BulkResultEnforcementHearing } from '../model';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';
import { toHearingsById, updateHearingsSelection } from '../utils/bulk-result-enforcement.helper';

export interface BulkResultEnforcementSearchState {
  filterOptions: BulkResultEnforcementFilters;
  hearings: BulkResultEnforcementHearing[];
  hearingsById: Record<string, BulkResultEnforcementHearing>;
  totalPages: number;
  totalMatched: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
}

export const initialBulkResultEnforcementSearchState: BulkResultEnforcementSearchState = {
  filterOptions: {
    courtSession: 'ANY',
    pageNumber: 1,
    pageSize: 100
  },
  hearings: [],
  hearingsById: {},
  totalPages: 0,
  totalMatched: 0,
  selectedHearingIds: [],
  hasSearched: false
};

export interface SearchBulkResultEnforcement {
  filterOptions: BulkResultEnforcementFilters;
  resetSelection?: boolean;
}

interface SearchBulkResultEnforcementResult {
  hearings: BulkResultEnforcementHearing[];
  totalPages?: number;
  totalMatched?: number;
  resetSelection?: boolean;
}

export const withBulkResultEnforcementSearch = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementSearchState),
    withComputed(({ hearings, hearingsById, selectedHearingIds }) => ({
      selectedHearings: computed(() => {
        const hearingsLookup = hearingsById();
        return selectedHearingIds()
          .map(hearingId => hearingsLookup[hearingId])
          .filter((hearing): hearing is BulkResultEnforcementHearing => !!hearing);
      }),
      allHearingsSelected: computed(
        () =>
          hearings().length > 0 &&
          hearings().every(hearing => selectedHearingIds().includes(hearing.id))
      )
    })),
    withMethods((store, bulkResultEnforcementService = inject(BulkResultEnforcementService)) => {
      const applySearchResult = (result: SearchBulkResultEnforcementResult) =>
        patchState(store, state => ({
          hearings: result.hearings,
          totalPages: result.totalPages ?? 0,
          totalMatched: result.totalMatched ?? 0,
          selectedHearingIds: result.resetSelection ?? true ? [] : state.selectedHearingIds,
          hearingsById:
            result.resetSelection ?? true
              ? toHearingsById(result.hearings)
              : { ...state.hearingsById, ...toHearingsById(result.hearings) },
          hasSearched: true
        }));

      return {
        setHearingsSelection: (hearingIds: string[], selected: boolean) =>
          patchState(store, state => ({
            selectedHearingIds: updateHearingsSelection(
              state.selectedHearingIds,
              hearingIds,
              selected
            )
          })),
        search: rxMethod<SearchBulkResultEnforcement>(
          pipe(
            tap(({ filterOptions }) => patchState(store, () => ({ filterOptions }))),
            switchMap(({ filterOptions, resetSelection }) =>
              bulkResultEnforcementService.getHearings(filterOptions).pipe(
                tapResponse({
                  next: ({ hearings, totalPages, totalMatched }) =>
                    applySearchResult({ hearings, totalPages, totalMatched, resetSelection }),
                  error: () =>
                    applySearchResult({
                      hearings: [],
                      totalPages: 0,
                      totalMatched: 0,
                      resetSelection
                    })
                })
              )
            )
          )
        )
      };
    })
  );
