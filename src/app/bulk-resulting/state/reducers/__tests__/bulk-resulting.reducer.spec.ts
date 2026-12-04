import { bulkResultingReducer } from '../bulk-resulting.reducer';
import { BulkResultingActions } from '../../actions';
import { initialState } from '../../bulk-resulting.state';
import { BulkResultingHearing, MAX_BULK_RESULTING_SELECTION } from '../../../model';
import { ResolvedParsedResult } from '../../../../results/results.interfaces';

const hearing = { id: '1' } as BulkResultingHearing;

describe('bulkResultingReducer', () => {
  it('should not have searched before a search is performed', () => {
    expect(initialState.hasSearched).toBe(false);
  });

  it('should not select any hearings on search success', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
    );
    expect(state.hearings).toEqual([hearing]);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should retain the current selection when a search success is for a page change', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
    );
    const selectedState = bulkResultingReducer(
      searchedState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const state = bulkResultingReducer(
      selectedState,
      BulkResultingActions.searchBulkResultingSuccess({
        hearings: [{ id: '2' } as BulkResultingHearing],
        resetSelection: false
      })
    );
    expect(state.hearings).toEqual([{ id: '2' }]);
    expect(state.selectedHearingIds).toEqual(['1']);
  });

  it('should keep selected hearings from earlier pages available after navigating to another page', () => {
    const page1State = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
    );
    const page1Selected = bulkResultingReducer(
      page1State,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const page2State = bulkResultingReducer(
      page1Selected,
      BulkResultingActions.searchBulkResultingSuccess({
        hearings: [{ id: '2' } as BulkResultingHearing],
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
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
    );
    const state = bulkResultingReducer(
      searchedState,
      BulkResultingActions.searchBulkResultingSuccess({
        hearings: [{ id: '2' } as BulkResultingHearing],
        resetSelection: true
      })
    );
    expect(state.hearingsById).toEqual({ '2': { id: '2' } });
  });

  it('should store the totalMatched count returned by the search', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing], totalMatched: 237 })
    );
    expect(state.totalMatched).toBe(237);
  });

  it('should default totalMatched to 0 when the search does not return one', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
    );
    expect(state.totalMatched).toBe(0);
  });

  it('should mark hasSearched even when the search returns no hearings', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [] })
    );
    expect(state.hearings).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should toggle a hearing into the selection', () => {
    const searchedState = bulkResultingReducer(
      initialState,
      BulkResultingActions.searchBulkResultingSuccess({ hearings: [hearing] })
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

  it('should not select more than the maximum allowed number of hearings', () => {
    const hearingIds = Array.from({ length: MAX_BULK_RESULTING_SELECTION + 10 }, (_, i) => `${i}`);
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds, selected: true })
    );
    expect(state.selectedHearingIds).toHaveLength(MAX_BULK_RESULTING_SELECTION);
    expect(state.selectedHearingIds).toEqual(hearingIds.slice(0, MAX_BULK_RESULTING_SELECTION));
  });

  it('should still allow deselecting hearings once the maximum has been reached', () => {
    const hearingIds = Array.from({ length: MAX_BULK_RESULTING_SELECTION }, (_, i) => `${i}`);
    const fullState = bulkResultingReducer(
      initialState,
      BulkResultingActions.setHearingsSelection({ hearingIds, selected: true })
    );
    const state = bulkResultingReducer(
      fullState,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['0'], selected: false })
    );
    expect(state.selectedHearingIds).toHaveLength(MAX_BULK_RESULTING_SELECTION - 1);
    expect(state.selectedHearingIds).not.toContain('0');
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
