import { RotaBusinessType } from '@cpp/reference-data';
import { bulkResultEnforcementReducer } from '../bulk-result-enforcement.reducer';
import { BulkResultEnforcementActions } from '../../actions';
import { initialState } from '../../bulk-result-enforcement.state';
import {
  BulkResultEnforcementHearing,
  MAX_BULK_RESULT_ENFORCEMENT_SELECTION
} from '../../../model';

const hearing = { id: '1' } as BulkResultEnforcementHearing;

describe('bulkResultEnforcementReducer', () => {
  it('should not have searched before a search is performed', () => {
    expect(initialState.hasSearched).toBe(false);
  });

  it('should not select any hearings on search success', () => {
    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    expect(state.hearings).toEqual([hearing]);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should retain the current selection when a search success is for a page change', () => {
    const searchedState = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    const selectedState = bulkResultEnforcementReducer(
      searchedState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const state = bulkResultEnforcementReducer(
      selectedState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
        hearings: [{ id: '2' } as BulkResultEnforcementHearing],
        resetSelection: false
      })
    );
    expect(state.hearings).toEqual([{ id: '2' }]);
    expect(state.selectedHearingIds).toEqual(['1']);
  });

  it('should keep selected hearings from earlier pages available after navigating to another page', () => {
    const page1State = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    const page1Selected = bulkResultEnforcementReducer(
      page1State,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const page2State = bulkResultEnforcementReducer(
      page1Selected,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
        hearings: [{ id: '2' } as BulkResultEnforcementHearing],
        resetSelection: false
      })
    );
    const state = bulkResultEnforcementReducer(
      page2State,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['2'], selected: true })
    );

    expect(state.selectedHearingIds).toEqual(['1', '2']);
    expect(state.hearingsById['1']).toEqual(hearing);
    expect(state.hearingsById['2']).toEqual({ id: '2' });
  });

  it('should discard the cached hearings when the selection is reset for a new search', () => {
    const searchedState = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    const state = bulkResultEnforcementReducer(
      searchedState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
        hearings: [{ id: '2' } as BulkResultEnforcementHearing],
        resetSelection: true
      })
    );
    expect(state.hearingsById).toEqual({ '2': { id: '2' } });
  });

  it('should store the totalMatched count returned by the search', () => {
    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
        hearings: [hearing],
        totalMatched: 237
      })
    );
    expect(state.totalMatched).toBe(237);
  });

  it('should default totalMatched to 0 when the search does not return one', () => {
    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    expect(state.totalMatched).toBe(0);
  });

  it('should mark hasSearched even when the search returns no hearings', () => {
    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [] })
    );
    expect(state.hearings).toEqual([]);
    expect(state.hasSearched).toBe(true);
  });

  it('should toggle a hearing into the selection', () => {
    const searchedState = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({ hearings: [hearing] })
    );
    const state = bulkResultEnforcementReducer(
      searchedState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    expect(state.selectedHearingIds).toEqual(['1']);
  });

  it('should toggle a hearing out of the selection', () => {
    const selectedState = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    const state = bulkResultEnforcementReducer(
      selectedState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
    expect(state.selectedHearingIds).toEqual([]);
  });

  it('should not select more than the maximum allowed number of hearings', () => {
    const hearingIds = Array.from(
      { length: MAX_BULK_RESULT_ENFORCEMENT_SELECTION + 10 },
      (_, i) => `${i}`
    );
    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds, selected: true })
    );
    expect(state.selectedHearingIds).toHaveLength(MAX_BULK_RESULT_ENFORCEMENT_SELECTION);
    expect(state.selectedHearingIds).toEqual(
      hearingIds.slice(0, MAX_BULK_RESULT_ENFORCEMENT_SELECTION)
    );
  });

  it('should still allow deselecting hearings once the maximum has been reached', () => {
    const hearingIds = Array.from(
      { length: MAX_BULK_RESULT_ENFORCEMENT_SELECTION },
      (_, i) => `${i}`
    );
    const fullState = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds, selected: true })
    );
    const state = bulkResultEnforcementReducer(
      fullState,
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['0'], selected: false })
    );
    expect(state.selectedHearingIds).toHaveLength(MAX_BULK_RESULT_ENFORCEMENT_SELECTION - 1);
    expect(state.selectedHearingIds).not.toContain('0');
  });

  it('should store the business types on load success', () => {
    const businessTypes = [{ typeCode: 'TRI', typeDescription: 'Trial' }] as RotaBusinessType[];

    const state = bulkResultEnforcementReducer(
      initialState,
      BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess({ businessTypes })
    );

    expect(state.businessTypes).toEqual(businessTypes);
  });
});
