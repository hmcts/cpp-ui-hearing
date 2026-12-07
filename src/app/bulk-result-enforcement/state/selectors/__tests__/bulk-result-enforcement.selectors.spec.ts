import {
  getSelectedHearingIds,
  getSelectedHearings,
  getBulkResultEnforcementVM,
  getHasSearched
} from '../bulk-result-enforcement.selectors';
import { BulkResultEnforcementFeatureState } from '../../bulk-result-enforcement.state';
import { BulkResultEnforcementHearing } from '../../../model';

describe('bulkResultEnforcementSelectors', () => {
  const hearing = {
    id: '1',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1'
  } as BulkResultEnforcementHearing;

  const state = {
    bulkResultEnforcement: {
      filterOptions: {},
      hearings: [hearing],
      hearingsById: { '1': hearing },
      totalMatched: 237,
      selectedHearingIds: ['1'],
      hasSearched: true
    }
  } as unknown as BulkResultEnforcementFeatureState;

  it('should get selectedHearingIds', () => {
    expect(getSelectedHearingIds(state)).toEqual(['1']);
  });

  it('should get selected hearings from the hearings cache, even for hearings not on the current page', () => {
    const otherPageHearing = {
      id: '2',
      hearingDate: '2024-08-14',
      courtRoomId: 'room-2',
      courtRoomName: 'Courtroom 2'
    } as BulkResultEnforcementHearing;

    const multiPageState = {
      bulkResultEnforcement: {
        ...state.bulkResultEnforcement,
        hearings: [otherPageHearing],
        hearingsById: { '1': hearing, '2': otherPageHearing },
        selectedHearingIds: ['1', '2']
      }
    } as unknown as BulkResultEnforcementFeatureState;

    expect(getSelectedHearings(multiPageState)).toEqual([hearing, otherPageHearing]);
  });

  it('should get hasSearched', () => {
    expect(getHasSearched(state)).toBe(true);
  });

  it('should group hearings into sections for the view model', () => {
    const vm = getBulkResultEnforcementVM(state);
    expect(vm.totalNumber).toBe(1);
    expect(vm.totalMatched).toBe(237);
    expect(vm.hasSearched).toBe(true);
    expect(vm.sections).toEqual([
      {
        key: '2024-08-13|room-1',
        hearingDate: '2024-08-13',
        courtRoomName: 'Courtroom 1',
        judiciary: undefined,
        hearings: [hearing]
      }
    ]);
  });

  it('should report an empty, unsearched view model when there is no bulk resulting state', () => {
    const vm = getBulkResultEnforcementVM({} as BulkResultEnforcementFeatureState);
    expect(vm.totalNumber).toBe(0);
    expect(vm.hasSearched).toBe(false);
  });
});
