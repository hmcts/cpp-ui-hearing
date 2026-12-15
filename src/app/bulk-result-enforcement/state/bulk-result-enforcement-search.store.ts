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
import {
  BulkResultEnforcementFilters,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup
} from '../model';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';
import {
  toHearings,
  toHearingsById,
  updateHearingsSelection
} from '../utils/bulk-result-enforcement.helper';

export interface BulkResultEnforcementSearchState {
  filterOptions: BulkResultEnforcementFilters;
  groups: BulkResultEnforcementHearingGroup[];
  hearingsById: Record<string, BulkResultEnforcementHearing>;
  totalPages: number;
  totalMatched: number;
  displayedCount: number;
  pageSize: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
  inFlightCount: number;
}

export const initialBulkResultEnforcementSearchState: BulkResultEnforcementSearchState = {
  filterOptions: {
    courtSession: 'ANY',
    pageNumber: 1,
    pageSize: 100
  },
  groups: [],
  hearingsById: {},
  totalPages: 0,
  totalMatched: 0,
  displayedCount: 0,
  pageSize: 100,
  selectedHearingIds: [],
  hasSearched: false,
  inFlightCount: 0
};

export interface SearchBulkResultEnforcement {
  filterOptions: BulkResultEnforcementFilters;
  resetSelection?: boolean;
}

interface SearchBulkResultEnforcementResult {
  groups: BulkResultEnforcementHearingGroup[];
  totalPages?: number;
  totalMatched?: number;
  displayedCount?: number;
  pageSize?: number;
  inFlightCount?: number;
  resetSelection?: boolean;
}

export const withBulkResultEnforcementSearch = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementSearchState),
    withComputed(({ groups }) => ({
      // Selector: derives the flat, table-ready hearings from the raw backend groups.
      hearings: computed(() => toHearings(groups()))
    })),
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
      const applySearchResult = (result: SearchBulkResultEnforcementResult) => {
        patchState(store, state => ({
          groups: result.groups,
          totalPages: result.totalPages ?? 0,
          totalMatched: result.totalMatched ?? 0,
          displayedCount: result.displayedCount ?? toHearings(result.groups).length,
          pageSize: result.pageSize ?? state.pageSize,
          inFlightCount: result.inFlightCount ?? 0
        }));

        const hearings = store.hearings();
        patchState(store, state => ({
          selectedHearingIds: result.resetSelection ?? true ? [] : state.selectedHearingIds,
          hearingsById:
            result.resetSelection ?? true
              ? toHearingsById(hearings)
              : { ...state.hearingsById, ...toHearingsById(hearings) },
          hasSearched: true
        }));
      };

      return {
        setHearingsSelection: (hearingIds: string[], selected: boolean, maxSelection: number) =>
          patchState(store, state => ({
            selectedHearingIds: updateHearingsSelection(
              state.selectedHearingIds,
              hearingIds,
              selected,
              maxSelection
            )
          })),
        // Used once a batch has been submitted and the user wants to start a
        // fresh search/selection (e.g. "Result more cases"), rather than
        // leaving the just-submitted (now in-flight) hearings looking
        // selectable in a stale, unrefreshed table.
        clearHearingsSelection: (): void =>
          patchState(
            store,
            (): Partial<BulkResultEnforcementSearchState> => ({
              selectedHearingIds: []
            })
          ),
        search: rxMethod<SearchBulkResultEnforcement>(
          pipe(
            tap(({ filterOptions }) => patchState(store, () => ({ filterOptions }))),
            switchMap(({ filterOptions, resetSelection }) =>
              bulkResultEnforcementService.getHearings(filterOptions).pipe(
                tapResponse({
                  next: ({
                    groups,
                    totalPages,
                    totalMatched,
                    displayedCount,
                    pageSize,
                    inFlightCount
                  }) =>
                    applySearchResult({
                      groups,
                      totalPages,
                      totalMatched,
                      displayedCount,
                      pageSize,
                      inFlightCount,
                      resetSelection
                    }),
                  error: () =>
                    applySearchResult({
                      groups: [],
                      totalPages: 0,
                      totalMatched: 0,
                      displayedCount: 0,
                      inFlightCount: 0,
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
