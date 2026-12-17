import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { of, throwError } from 'rxjs';
import {
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup,
  BulkResultEnforcementHearingsResponse
} from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import {
  initialBulkResultEnforcementSearchState,
  withBulkResultEnforcementSearch
} from '../bulk-result-enforcement-search.store';

const maxSelection = 100;

function toGroups(hearings: BulkResultEnforcementHearing[]): BulkResultEnforcementHearingGroup[] {
  return hearings.map(hearing => ({
    courtRoomId: hearing.courtRoomId,
    courtRoomName: hearing.courtRoomName,
    hearingDate: hearing.hearingDate,
    hearings: [
      {
        hearingId: hearing.id,
        cases: [{ caseId: hearing.caseId }],
        hearingType: hearing.hearingType,
        businessType: hearing.businessType,
        defendantName: hearing.defendantName,
        firstName: hearing.firstName,
        lastName: hearing.lastName,
        organisationName: hearing.organisationName,
        dateOfBirth: hearing.dateOfBirth,
        accountNumber: hearing.accountNumber,
        urn: hearing.urn,
        offenceTitles: hearing.offences,
        failedToShare: hearing.failedToShare
      }
    ]
  }));
}

describe('withBulkResultEnforcementSearch', () => {
  const StoreClass = signalStore(withBulkResultEnforcementSearch());
  type SearchTestStore = InstanceType<typeof StoreClass>;
  let store: SearchTestStore;
  let bulkResultEnforcementService: jest.Mocked<Pick<BulkResultEnforcementService, 'getHearings'>>;

  const hearing = { id: '1', caseId: '' } as BulkResultEnforcementHearing;

  beforeEach(() => {
    bulkResultEnforcementService = { getHearings: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        StoreClass
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should create the store with the initial state', () => {
    expect(store.filterOptions()).toEqual(initialBulkResultEnforcementSearchState.filterOptions);
    expect(store.hearings()).toEqual([]);
    expect(store.hasSearched()).toBe(false);
    expect(store.selectedHearingIds()).toEqual([]);
  });

  describe('search', () => {
    it('should not have searched before a search is performed', () => {
      expect(store.hasSearched()).toBe(false);
    });

    it('should not select any hearings on search success', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );

      store.search({ filterOptions: {} });

      expect(store.hearings()).toEqual([hearing]);
      expect(store.selectedHearingIds()).toEqual([]);
      expect(store.hasSearched()).toBe(true);
    });

    it('should retain the current selection when a search success is for a page change', () => {
      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );
      store.search({ filterOptions: {} });
      store.setHearingsSelection(['1'], true, maxSelection);

      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({
          groups: toGroups([{ id: '2', caseId: '' } as BulkResultEnforcementHearing]),
          totalPages: 0,
          totalMatched: 0,
          inFlightCount: 0
        })
      );
      store.search({ filterOptions: {}, resetSelection: false });

      expect(store.hearings()).toEqual([{ id: '2', caseId: '' }]);
      expect(store.selectedHearingIds()).toEqual(['1']);
    });

    it('should keep selected hearings from earlier pages available after navigating to another page', () => {
      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );
      store.search({ filterOptions: {} });
      store.setHearingsSelection(['1'], true, maxSelection);

      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({
          groups: toGroups([{ id: '2', caseId: '' } as BulkResultEnforcementHearing]),
          totalPages: 0,
          totalMatched: 0,
          inFlightCount: 0
        })
      );
      store.search({ filterOptions: {}, resetSelection: false });
      store.setHearingsSelection(['2'], true, maxSelection);

      expect(store.selectedHearingIds()).toEqual(['1', '2']);
      expect(store.hearingsById()['1']).toEqual(hearing);
      expect(store.hearingsById()['2']).toEqual({ id: '2', caseId: '' });
    });

    it('should discard the cached hearings when the selection is reset for a new search', () => {
      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );
      store.search({ filterOptions: {} });

      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({
          groups: toGroups([{ id: '2', caseId: '' } as BulkResultEnforcementHearing]),
          totalPages: 0,
          totalMatched: 0,
          inFlightCount: 0
        })
      );
      store.search({ filterOptions: {}, resetSelection: true });

      expect(store.hearingsById()).toEqual({ '2': { id: '2', caseId: '' } });
    });

    it('should store the totalMatched count returned by the search', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 237, inFlightCount: 0 })
      );

      store.search({ filterOptions: {} });

      expect(store.totalMatched()).toBe(237);
    });

    it('should default totalMatched to 0 when the search does not return one', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({
          groups: toGroups([hearing]),
          totalPages: 0
        } as BulkResultEnforcementHearingsResponse)
      );

      store.search({ filterOptions: {} });

      expect(store.totalMatched()).toBe(0);
    });

    it('should store the displayedCount returned by the search', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({
          groups: toGroups([hearing]),
          totalPages: 0,
          totalMatched: 237,
          displayedCount: 100,
          inFlightCount: 0
        })
      );

      store.search({ filterOptions: {} });

      expect(store.displayedCount()).toBe(100);
    });

    it('should default displayedCount to the number of hearings returned when not provided', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 1, inFlightCount: 0 })
      );

      store.search({ filterOptions: {} });

      expect(store.displayedCount()).toBe(1);
    });

    it('should mark hasSearched even when the search returns no hearings', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );

      store.search({ filterOptions: {} });

      expect(store.hearings()).toEqual([]);
      expect(store.hasSearched()).toBe(true);
    });

    it('should mark hasSearched and clear hearings when the search fails', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(throwError(() => new Error('boom')));

      store.search({ filterOptions: {} });

      expect(store.hearings()).toEqual([]);
      expect(store.totalPages()).toBe(0);
      expect(store.totalMatched()).toBe(0);
      expect(store.hasSearched()).toBe(true);
    });

    it('should update the filterOptions as soon as a search is triggered', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );

      store.search({ filterOptions: { courtSession: 'AM' } });

      expect(store.filterOptions()).toEqual({ courtSession: 'AM' });
    });
  });

  describe('resetSearch', () => {
    it('should reset the filters, results and selection back to the initial state', () => {
      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({ groups: toGroups([hearing]), totalPages: 2, totalMatched: 1, inFlightCount: 1 })
      );
      store.search({ filterOptions: { courtSession: 'AM', pageNumber: 1, pageSize: 100 } });
      store.setHearingsSelection(['1'], true, maxSelection);

      store.resetSearch();

      expect(store.filterOptions()).toEqual(initialBulkResultEnforcementSearchState.filterOptions);
      expect(store.hearings()).toEqual([]);
      expect(store.hearingsById()).toEqual({});
      expect(store.hasSearched()).toBe(false);
      expect(store.selectedHearingIds()).toEqual([]);
      expect(store.totalMatched()).toBe(0);
    });
  });

  describe('setHearingsSelection', () => {
    it('should toggle a hearing into the selection', () => {
      store.setHearingsSelection(['1'], true, maxSelection);
      expect(store.selectedHearingIds()).toEqual(['1']);
    });

    it('should toggle a hearing out of the selection', () => {
      store.setHearingsSelection(['1'], true, maxSelection);
      store.setHearingsSelection(['1'], false, maxSelection);
      expect(store.selectedHearingIds()).toEqual([]);
    });

    it('should not select more than the maximum allowed number of hearings', () => {
      const hearingIds = Array.from({ length: maxSelection + 10 }, (_, i) => `${i}`);

      store.setHearingsSelection(hearingIds, true, maxSelection);

      expect(store.selectedHearingIds()).toHaveLength(maxSelection);
      expect(store.selectedHearingIds()).toEqual(hearingIds.slice(0, maxSelection));
    });

    it('should still allow deselecting hearings once the maximum has been reached', () => {
      const hearingIds = Array.from({ length: maxSelection }, (_, i) => `${i}`);
      store.setHearingsSelection(hearingIds, true, maxSelection);

      store.setHearingsSelection(['0'], false, maxSelection);

      expect(store.selectedHearingIds()).toHaveLength(maxSelection - 1);
      expect(store.selectedHearingIds()).not.toContain('0');
    });

    it('should cap the selection at whatever maxSelection value the caller supplies', () => {
      const hearingIds = Array.from({ length: 10 }, (_, i) => `${i}`);

      store.setHearingsSelection(hearingIds, true, 5);

      expect(store.selectedHearingIds()).toHaveLength(5);
      expect(store.selectedHearingIds()).toEqual(hearingIds.slice(0, 5));
    });
  });

  describe('selectedHearings', () => {
    it('should get selected hearings from the hearings cache, even for hearings not on the current page', () => {
      const otherPageHearing = { id: '2', caseId: '' } as BulkResultEnforcementHearing;

      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );
      store.search({ filterOptions: {} });
      store.setHearingsSelection(['1'], true, maxSelection);

      bulkResultEnforcementService.getHearings.mockReturnValueOnce(
        of({
          groups: toGroups([otherPageHearing]),
          totalPages: 0,
          totalMatched: 0,
          inFlightCount: 0
        })
      );
      store.search({ filterOptions: {}, resetSelection: false });
      store.setHearingsSelection(['2'], true, maxSelection);

      expect(store.selectedHearings()).toEqual([hearing, otherPageHearing]);
    });
  });

  describe('allHearingsSelected', () => {
    it('should be false when there are no hearings', () => {
      expect(store.allHearingsSelected()).toBe(false);
    });

    it('should be true once every hearing on the page is selected', () => {
      bulkResultEnforcementService.getHearings.mockReturnValue(
        of({ groups: toGroups([hearing]), totalPages: 0, totalMatched: 0, inFlightCount: 0 })
      );
      store.search({ filterOptions: {} });

      store.setHearingsSelection(['1'], true, maxSelection);

      expect(store.allHearingsSelected()).toBe(true);
    });
  });
});
