import { inject } from '@angular/core';
import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { pipe, switchMap, tap } from 'rxjs';
import { OrganisationUnit } from '@cpp/reference-data';
import { HearingSlot, SchedulingService, SearchHearingSlotsParams } from '@cpp/scheduling';

export interface AllocateHearingTarget {
  id: string;
  path: string[];
}

export interface BulkResultEnforcementAllocateHearingState {
  selectedCourtCentre: OrganisationUnit | null;
  // Identifies which result row/child "Find an available hearing" was
  // clicked for, so the chosen slot can be written back to the right place
  // once the user returns from this route.
  pendingTarget: AllocateHearingTarget | null;
  filters: SearchHearingSlotsParams | null;
  hearingSlots: HearingSlot[];
  // -1 means no search has been performed yet, matching the "sessions found"
  // message's own visibility convention in the reused scheduling components.
  totalResults: number;
  currentPage: number;
  // Named distinctly from the hearing-search feature's own `pageSize` -
  // signalStore features composed into the same store can't share state
  // member names.
  hearingSlotsPageSize: number;
}

export const initialBulkResultEnforcementAllocateHearingState: BulkResultEnforcementAllocateHearingState =
  {
    selectedCourtCentre: null,
    pendingTarget: null,
    filters: null,
    hearingSlots: [],
    totalResults: -1,
    currentPage: 1,
    hearingSlotsPageSize: 10
  };

export const withBulkResultEnforcementAllocateHearing = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementAllocateHearingState),
    withMethods((store, schedulingService = inject(SchedulingService)) => ({
      setSelectedCourtCentre: (courtCentre: OrganisationUnit): void =>
        patchState(store, () => ({ selectedCourtCentre: courtCentre })),
      setPendingAllocateHearingTarget: (target: AllocateHearingTarget | null): void =>
        patchState(store, () => ({ pendingTarget: target })),
      // Clears any stale results from a previous pass through this sub-flow -
      // called whenever a court is (re-)selected, since that's the sole entry
      // point into allocate-hearing (see court-selection.container.ts).
      resetHearingSlots: (): void =>
        patchState(store, () => ({
          filters: initialBulkResultEnforcementAllocateHearingState.filters,
          hearingSlots: initialBulkResultEnforcementAllocateHearingState.hearingSlots,
          totalResults: initialBulkResultEnforcementAllocateHearingState.totalResults,
          currentPage: initialBulkResultEnforcementAllocateHearingState.currentPage
        })),
      searchHearingSlots: rxMethod<SearchHearingSlotsParams>(
        pipe(
          tap(filters => patchState(store, () => ({ filters }))),
          switchMap(filters =>
            schedulingService.searchHearingSlots(filters).pipe(
              tapResponse({
                next: ({ hearingSlots, totalResults }) =>
                  patchState(store, () => ({
                    hearingSlots,
                    totalResults,
                    currentPage: filters.pageNumber ?? 1
                  })),
                error: () =>
                  patchState(store, () => ({ hearingSlots: [] as HearingSlot[], totalResults: 0 }))
              })
            )
          )
        )
      )
    }))
  );
