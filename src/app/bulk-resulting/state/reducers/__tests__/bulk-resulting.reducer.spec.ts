import { bulkResultingReducer } from '../bulk-resulting.reducer';
import { BulkResultingActions } from '../../actions';
import { initialState } from '../../bulk-resulting.state';
import {
  BulkResultingHearing,
  BulkResultingSearchResult,
  DEFAULT_MAX_BATCH_SIZE
} from '../../../model';
import { ResolvedParsedResult } from '../../../../results/results.interfaces';

const hearing = { id: '1' } as BulkResultingHearing;

const result = (
  hearings: BulkResultingHearing[],
  overrides: Partial<BulkResultingSearchResult> = {}
): BulkResultingSearchResult => ({
  hearings,
  totalPages: 1,
  totalMatched: hearings.length,
  displayedCount: hearings.length,
  inFlightCount: 0,
  ...overrides
});

describe('bulkResultingReducer', () => {
  it('should not have searched before a search is performed', () => {
    expect(initialState.hasSearched).toBe(false);
  });

  it('should not select any hearings on search success', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    expect(state.hearings).toEqual([hearing]);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should retain the current selection when a search success is for a page change', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    const selectedState = bulkResultingReducer(
      searchedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const state = bulkResultingReducer(
      selectedState,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '2' } as BulkResultingHearing]),
        resetSelection: false
      })
    );
    expect(state.hearings).toEqual([{ id: '2' }]);
    expect(state.selectedHearingIds).toEqual(['1']);
  });

  it('should keep selected hearings from earlier pages available after navigating to another page', () => {
    const page1State = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    const page1Selected = bulkResultingReducer(
      page1State,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const page2State = bulkResultingReducer(
      page1Selected,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '2' } as BulkResultingHearing]),
        resetSelection: false
      })
    );
    const state = bulkResultingReducer(
      page2State,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['2'], selected: true })
    );

    expect(state.selectedHearingIds).toEqual(['1', '2']);
    expect(state.hearingsById['1']).toEqual(hearing);
    expect(state.hearingsById['2']).toEqual({ id: '2' });
  });

  it('should discard the cached hearings when the selection is reset for a new search', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    const state = bulkResultingReducer(
      searchedState,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '2' } as BulkResultingHearing]),
        resetSelection: true
      })
    );
    expect(state.hearingsById).toEqual({ '2': { id: '2' } });
  });

  it('should store the counts returned by the search', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([hearing], {
          totalPages: 3,
          totalMatched: 237,
          displayedCount: 100,
          inFlightCount: 4
        })
      })
    );
    expect(state.totalPages).toBe(3);
    expect(state.totalMatched).toBe(237);
    expect(state.displayedCount).toBe(100);
    expect(state.inFlightCount).toBe(4);
  });

  it('should clear an earlier search error when a new search starts', () => {
    const failedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingFailure({ error: { status: 503 } })
    );
    const state = bulkResultingReducer(
      failedState,
      BulkResultingActions.searchBulkResulting({ filterOptions: { hearingDate: '2024-08-13' } })
    );
    expect(state.searchError).toBeNull();
    expect(state.filterOptions).toEqual({ hearingDate: '2024-08-13' });
  });

  it('should store the error and show no results when the search fails', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    const state = bulkResultingReducer(
      searchedState,
      BulkResultingActions.searchBulkResultingFailure({
        error: { status: 422, code: 'TOO_MANY_RESULTS' }
      })
    );
    expect(state.searchError).toEqual({ status: 422, code: 'TOO_MANY_RESULTS' });
    expect(state.hearings).toEqual([]);
    expect(state.totalMatched).toBe(0);
    expect(state.hasSearched).toBe(false);
    expect(state.selectedHearingIds).toEqual([]);
  });

  it('should keep the page on screen, its selection and its page number when a page change fails', () => {
    const page1Filters = { hearingDate: '2024-08-13', pageNumber: 1 };
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([hearing], { totalPages: 3, totalMatched: 237, displayedCount: 100 }),
        filterOptions: page1Filters
      })
    );
    const selectedState = bulkResultingReducer(
      searchedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const loadingState = bulkResultingReducer(
      selectedState,
      BulkResultingActions.searchBulkResulting({
        filterOptions: { ...page1Filters, pageNumber: 2 },
        resetSelection: false
      })
    );
    const state = bulkResultingReducer(
      loadingState,
      BulkResultingActions.searchBulkResultingFailure({
        error: { status: 503 },
        resetSelection: false
      })
    );

    expect(state.searchError).toEqual({ status: 503 });
    expect(state.filterOptions.pageNumber).toBe(1);
    expect(state.hearings).toEqual([hearing]);
    expect(state.totalPages).toBe(3);
    expect(state.totalMatched).toBe(237);
    expect(state.displayedCount).toBe(100);
    expect(state.hasSearched).toBe(true);
    expect(state.selectedHearingIds).toEqual(['1']);
    expect(state.hearingsById['1']).toEqual(hearing);
  });

  it('should move to the new page once a page change has loaded', () => {
    const page1Filters = { hearingDate: '2024-08-13', pageNumber: 1 };
    const loadingState = bulkResultingReducer(
      bulkResultingReducer(
        initialState,
        BulkResultingActions.searchBulkResultingSuccess({
          result: result([hearing]),
          filterOptions: page1Filters
        })
      ),
      BulkResultingActions.searchBulkResulting({
        filterOptions: { ...page1Filters, pageNumber: 2 },
        resetSelection: false
      })
    );
    expect(loadingState.filterOptions.pageNumber).toBe(1);

    const state = bulkResultingReducer(
      loadingState,
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '2' } as BulkResultingHearing]),
        filterOptions: { ...page1Filters, pageNumber: 2 },
        resetSelection: false
      })
    );
    expect(state.filterOptions.pageNumber).toBe(2);
  });

  it('should clear the filters, results, selection and error on reset, but keep the in-flight count', () => {
    const searchedState = bulkResultingReducer(
      bulkResultingReducer(
        initialState,
        BulkResultingActions.searchBulkResulting({
          filterOptions: { hearingDate: '2024-08-13', courtSession: 'AM' }
        })
      ),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([hearing], { inFlightCount: 2 })
      })
    );
    const selectedState = bulkResultingReducer(
      searchedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );

    const state = bulkResultingReducer(selectedState, BulkResultingActions.resetBulkResulting());

    expect(state).toEqual({ ...initialState, inFlightCount: 2 });
  });

  it('should mark hasSearched even when the search returns no hearings', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([]) })
    );
    expect(state.hearings).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should toggle a hearing into the selection', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    const state = bulkResultingReducer(
      searchedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    expect(state.selectedHearingIds).toEqual(['1']);
  });

  it('should toggle a hearing out of the selection', () => {
    const selectedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const state = bulkResultingReducer(
      selectedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
    expect(state.selectedHearingIds).toEqual([]);
  });

  it('should cap the selection at 100 until the configured batch size has loaded', () => {
    const hearingIds = Array.from({ length: DEFAULT_MAX_BATCH_SIZE + 10 }, (_, i) => `${i}`);
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds, selected: true })
    );
    expect(initialState.maxBatchSize).toBe(100);
    expect(state.selectedHearingIds).toEqual(hearingIds.slice(0, DEFAULT_MAX_BATCH_SIZE));
  });

  it('should store the configured batch size', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 3 })
    );
    expect(state.maxBatchSize).toBe(3);
  });

  it('should trim the selection to a lower configured batch size that arrives after selecting', () => {
    const selectedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['a', 'b', 'c'], selected: true })
    );
    const state = bulkResultingReducer(
      selectedState,
      BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 2 })
    );
    expect(state.maxBatchSize).toBe(2);
    expect(state.selectedHearingIds).toEqual(['a', 'b']);
  });

  it('should keep the same selection when it is within the configured batch size', () => {
    const selectedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['a', 'b'], selected: true })
    );
    const state = bulkResultingReducer(
      selectedState,
      BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 2 })
    );
    expect(state.selectedHearingIds).toBe(selectedState.selectedHearingIds);
  });

  it('should keep the default batch size when the config cannot be read', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.loadBulkResultingConfigFailure()
    );
    expect(state.maxBatchSize).toBe(DEFAULT_MAX_BATCH_SIZE);
  });

  describe('with a configured batch size of 3', () => {
    const cappedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 3 })
    );
    const select = (state: typeof initialState, hearingIds: string[], selected = true) =>
      bulkResultingReducer(
        state,
        BulkResultingActions.setHearingsSelection({ hearingIds, selected })
      );

    it('should select the first hearings in the order given, up to the cap', () => {
      const state = select(cappedState, ['c', 'a', 'd', 'b']);
      expect(state.selectedHearingIds).toEqual(['c', 'a', 'd']);
    });

    it('should count hearings already selected on other pages towards the cap', () => {
      const page1 = select(cappedState, ['p1-a', 'p1-b']);
      const state = select(page1, ['p2-a', 'p2-b', 'p2-c']);
      expect(state.selectedHearingIds).toEqual(['p1-a', 'p1-b', 'p2-a']);
    });

    it('should not select another hearing once the cap is reached', () => {
      const full = select(cappedState, ['a', 'b', 'c']);
      const state = select(full, ['d']);
      expect(state.selectedHearingIds).toEqual(['a', 'b', 'c']);
    });

    it('should allow a hearing to be deselected at the cap and another selected in its place', () => {
      const full = select(cappedState, ['a', 'b', 'c']);
      const freed = select(full, ['b'], false);
      const state = select(freed, ['d']);
      expect(freed.selectedHearingIds).toEqual(['a', 'c']);
      expect(state.selectedHearingIds).toEqual(['a', 'c', 'd']);
    });

    it('should not count a hearing that is already selected twice', () => {
      const some = select(cappedState, ['a', 'b']);
      const state = select(some, ['a', 'b', 'c', 'd']);
      expect(state.selectedHearingIds).toEqual(['a', 'b', 'c']);
    });

    it('should keep the selection made on other pages when a page change loads', () => {
      const page1 = select(
        bulkResultingReducer(
          cappedState,
          BulkResultingActions.searchBulkResultingSuccess({
            result: result([{ id: 'p1' } as BulkResultingHearing])
          })
        ),
        ['p1']
      );
      const state = bulkResultingReducer(
        page1,
        BulkResultingActions.searchBulkResultingSuccess({
          result: result([{ id: 'p2' } as BulkResultingHearing]),
          resetSelection: false
        })
      );
      expect(state.selectedHearingIds).toEqual(['p1']);
      expect(Object.keys(state.hearingsById)).toEqual(['p1', 'p2']);
    });

    it('should keep the configured batch size when the filters are reset', () => {
      const state = bulkResultingReducer(cappedState, BulkResultingActions.resetBulkResulting());
      expect(state.maxBatchSize).toBe(3);
    });
  });

  it('should store the parsed result on parseActionCodeSuccess', () => {
    const parsedResult = { resultDefinitionId: '1', label: 'NBWT' } as ResolvedParsedResult;
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.parseActionCodeSuccess({ parsedResult })
    );
    expect(state.parsedActionResult).toEqual(parsedResult);
  });

  it('should store the error on parseActionCodeFailure', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.parseActionCodeFailure({ error: 'parse failed' })
    );
    expect(state.parseActionError).toBe('parse failed');
  });

  it('should reset parsedActionResult and parseActionError on parseActionCode', () => {
    const erroredState = bulkResultingReducer(
      initialState,
      BulkResultingActions.parseActionCodeFailure({ error: 'parse failed' })
    );
    const state = bulkResultingReducer(
      erroredState,
      BulkResultingActions.parseActionCode({ actionCode: 'NBWT' })
    );
    expect(state.parsedActionResult).toBeNull();
    expect(state.parseActionError).toBeNull();
  });
});
