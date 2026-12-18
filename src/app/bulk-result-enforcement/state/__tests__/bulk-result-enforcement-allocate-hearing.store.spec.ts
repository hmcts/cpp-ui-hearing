import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { of, throwError } from 'rxjs';
import { OrganisationUnit } from '@cpp/reference-data';
import { HearingSlot, SchedulingService, SearchHearingSlotsParams } from '@cpp/scheduling';
import { withBulkResultEnforcementAllocateHearing } from '../bulk-result-enforcement-allocate-hearing.store';

describe('withBulkResultEnforcementAllocateHearing', () => {
  const StoreClass = signalStore(withBulkResultEnforcementAllocateHearing());
  type AllocateHearingTestStore = InstanceType<typeof StoreClass>;
  let store: AllocateHearingTestStore;
  let schedulingService: jest.Mocked<Pick<SchedulingService, 'searchHearingSlots'>>;

  const searchParams = {
    sessionStartDate: '2026-12-16',
    jurisdiction: 'MAGISTRATES',
    pageNumber: 1
  } as SearchHearingSlotsParams;

  beforeEach(() => {
    schedulingService = { searchHearingSlots: jest.fn() };

    TestBed.configureTestingModule({
      providers: [{ provide: SchedulingService, useValue: schedulingService }, StoreClass],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should start with no search performed and no court selected', () => {
    expect(store.selectedCourtCentre()).toBeNull();
    expect(store.hearingSlots()).toEqual([]);
    expect(store.totalResults()).toBe(-1);
  });

  it('should set the selected court centre', () => {
    const courtCentre = { id: 'court-1' } as OrganisationUnit;

    store.setSelectedCourtCentre(courtCentre);

    expect(store.selectedCourtCentre()).toBe(courtCentre);
  });

  it('should default to no pending allocate-hearing target', () => {
    expect(store.pendingTarget()).toBeNull();
  });

  it('should set and clear the pending allocate-hearing target', () => {
    store.setPendingAllocateHearingTarget({ id: 'entry-1', path: ['child'] });

    expect(store.pendingTarget()).toEqual({ id: 'entry-1', path: ['child'] });

    store.setPendingAllocateHearingTarget(null);

    expect(store.pendingTarget()).toBeNull();
  });

  describe('searchHearingSlots', () => {
    it('should store the hearing slots, total results and current page returned by the service', () => {
      const hearingSlots = [{ courtScheduleId: 'slot-1' } as HearingSlot];
      schedulingService.searchHearingSlots.mockReturnValue(
        of({ hearingSlots, totalResults: 237, notes: [] })
      );

      store.searchHearingSlots(searchParams);

      expect(schedulingService.searchHearingSlots).toHaveBeenCalledWith(searchParams);
      expect(store.hearingSlots()).toBe(hearingSlots);
      expect(store.totalResults()).toBe(237);
      expect(store.currentPage()).toBe(1);
      expect(store.filters()).toEqual(searchParams);
    });

    it('should default the current page to 1 when the search params omit a page number', () => {
      const { pageNumber: _pageNumber, ...paramsWithoutPage } = searchParams;
      schedulingService.searchHearingSlots.mockReturnValue(
        of({ hearingSlots: [], totalResults: 0, notes: [] })
      );

      store.searchHearingSlots(paramsWithoutPage as SearchHearingSlotsParams);

      expect(store.currentPage()).toBe(1);
    });

    it('should reset the hearing slots and report zero results when the search fails', () => {
      schedulingService.searchHearingSlots.mockReturnValue(throwError(() => new Error('failed')));

      store.searchHearingSlots(searchParams);

      expect(store.hearingSlots()).toEqual([]);
      expect(store.totalResults()).toBe(0);
    });
  });

  describe('resetHearingSlots', () => {
    it('should clear a previous search back to its initial state, without touching the selected court or pending target', () => {
      const hearingSlots = [{ courtScheduleId: 'slot-1' } as HearingSlot];
      schedulingService.searchHearingSlots.mockReturnValue(
        of({ hearingSlots, totalResults: 237, notes: [] })
      );
      store.searchHearingSlots(searchParams);
      const courtCentre = { id: 'court-1' } as OrganisationUnit;
      store.setSelectedCourtCentre(courtCentre);
      store.setPendingAllocateHearingTarget({ id: 'entry-1', path: ['child'] });

      store.resetHearingSlots();

      expect(store.hearingSlots()).toEqual([]);
      expect(store.totalResults()).toBe(-1);
      expect(store.currentPage()).toBe(1);
      expect(store.filters()).toBeNull();
      expect(store.selectedCourtCentre()).toBe(courtCentre);
      expect(store.pendingTarget()).toEqual({ id: 'entry-1', path: ['child'] });
    });
  });
});
