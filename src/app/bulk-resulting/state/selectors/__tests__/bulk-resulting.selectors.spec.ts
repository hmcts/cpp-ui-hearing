import {
  getSelectedHearingIds,
  getSelectedHearings,
  getBulkResultingVM,
  getHasSearched,
  getBulkResultDefinitions,
  getBulkResultDefinitionsStatus,
  getBulkResults,
  getCanContinueWithResults,
  getSearchedHearingDate,
  getInFlightCount,
  getMaxBatchSize,
  getSearchErrorMessage,
  getShouldLoadBulkResultDefinitions
} from '../bulk-resulting.selectors';
import { SEARCH_ERROR_MESSAGES } from '../../../utils/bulk-resulting.helper';
import { BulkResultingFeatureState } from '../../bulk-resulting.state';
import { BulkResultEntry, BulkResultingHearing } from '../../../model';

describe('bulkResultingSelectors', () => {
  const hearing = {
    id: '1',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1',
    failedToShare: false
  } as BulkResultingHearing;

  const state = {
    bulkResulting: {
      filterOptions: {},
      hearings: [hearing],
      hearingsById: { '1': hearing },
      totalMatched: 237,
      displayedCount: 1,
      inFlightCount: 3,
      selectedHearingIds: ['1'],
      maxBatchSize: 50,
      results: [],
      hasSearched: true,
      searchError: null
    }
  } as unknown as BulkResultingFeatureState;

  it('should keep the same sections when only the selection changes', () => {
    const before = getBulkResultingVM(state);
    const after = getBulkResultingVM({
      ...state,
      bulkResulting: { ...state.bulkResulting, selectedHearingIds: [] }
    } as BulkResultingFeatureState);

    expect(after.selectedHearingIds).toEqual([]);
    expect(after.sections).toBe(before.sections);
  });

  describe('business type', () => {
    const enfHearing = { ...hearing, businessType: 'ENF' } as BulkResultingHearing;
    const withBusinessTypes = (
      rotaBusinessTypes: { typeCode: string; typeDescription: string }[] | undefined
    ) =>
      ({
        ...state,
        bulkResulting: {
          ...state.bulkResulting,
          hearings: [enfHearing, { ...hearing, id: '2' }],
          hearingsById: { '1': enfHearing, '2': { ...hearing, id: '2' } },
          selectedHearingIds: ['1', '2']
        },
        referenceData: { rotaBusinessTypes }
      } as unknown as BulkResultingFeatureState);

    it('should give the description of the business type code in both tables', () => {
      const withEnf = withBusinessTypes([
        { typeCode: 'ENF', typeDescription: 'Enforcement - ad hoc (manual)' }
      ]);

      const sectionHearings = getBulkResultingVM(withEnf).sections[0].hearings;
      expect(sectionHearings.map(h => h.businessTypeDescription)).toEqual([
        'Enforcement - ad hoc (manual)',
        undefined
      ]);
      expect(sectionHearings[0].businessType).toBe('ENF');
      expect(getSelectedHearings(withEnf).map(h => h.businessTypeDescription)).toEqual([
        'Enforcement - ad hoc (manual)',
        undefined
      ]);
    });

    it('should give the code when reference data has no description for it', () => {
      expect(
        getSelectedHearings(withBusinessTypes(undefined)).map(h => h.businessTypeDescription)
      ).toEqual(['ENF', undefined]);
    });
  });

  it('should get selectedHearingIds', () => {
    expect(getSelectedHearingIds(state)).toEqual(['1']);
  });

  it('should get selected hearings from the hearings cache, even for hearings not on the current page', () => {
    const otherPageHearing = {
      id: '2',
      hearingDate: '2024-08-14',
      courtRoomId: 'room-2',
      courtRoomName: 'Courtroom 2'
    } as BulkResultingHearing;

    const multiPageState = {
      bulkResulting: {
        ...state.bulkResulting,
        hearings: [otherPageHearing],
        hearingsById: { '1': hearing, '2': otherPageHearing },
        selectedHearingIds: ['1', '2']
      }
    } as unknown as BulkResultingFeatureState;

    expect(getSelectedHearings(multiPageState)).toEqual([hearing, otherPageHearing]);
  });

  it('should get the configured batch size', () => {
    expect(getMaxBatchSize(state)).toBe(50);
  });

  it('should fall back to a batch size of 100 when there is no bulk resulting state', () => {
    expect(getMaxBatchSize({} as BulkResultingFeatureState)).toBe(100);
  });

  it('should give the view model the selection and the cap, counting every page', () => {
    const vm = getBulkResultingVM({
      bulkResulting: { ...state.bulkResulting, selectedHearingIds: ['1', 'other-page'] }
    } as unknown as BulkResultingFeatureState);
    expect(vm.selectedHearingIds).toEqual(['1', 'other-page']);
    expect(vm.maxBatchSize).toBe(50);
  });

  it('should get hasSearched', () => {
    expect(getHasSearched(state)).toBe(true);
  });

  it('should group hearings into sections for the view model', () => {
    const vm = getBulkResultingVM(state);
    expect(vm.totalNumber).toBe(1);
    expect(vm.totalMatched).toBe(237);
    expect(vm.inFlightCount).toBe(3);
    expect(vm.hasSearched).toBe(true);
    expect(vm.searchErrorMessage).toBeNull();
    expect(vm.sections).toEqual([
      {
        key: '2024-08-13|room-1|0',
        hearingDate: '2024-08-13',
        courtRoomName: 'Courtroom 1',
        failedToShare: false,
        hearings: [hearing]
      }
    ]);
  });

  it('should use the displayed count from the service for "Showing x of y"', () => {
    const vm = getBulkResultingVM({
      bulkResulting: { ...state.bulkResulting, displayedCount: 100 }
    } as unknown as BulkResultingFeatureState);
    expect(vm.totalNumber).toBe(100);
  });

  it('should get the in-flight count for the banner', () => {
    expect(getInFlightCount(state)).toBe(3);
  });

  it('should turn the search error into a message', () => {
    const failedState = {
      bulkResulting: {
        ...state.bulkResulting,
        searchError: { status: 422, code: 'TOO_MANY_RESULTS' }
      }
    } as unknown as BulkResultingFeatureState;
    expect(getSearchErrorMessage(failedState)).toBe(SEARCH_ERROR_MESSAGES.TOO_MANY_RESULTS);
    expect(getBulkResultingVM(failedState).searchErrorMessage).toBe(
      SEARCH_ERROR_MESSAGES.TOO_MANY_RESULTS
    );
  });

  it('should report an empty, unsearched view model when there is no bulk resulting state', () => {
    const vm = getBulkResultingVM({} as BulkResultingFeatureState);
    expect(vm.totalNumber).toBe(0);
    expect(vm.inFlightCount).toBe(0);
    expect(vm.hasSearched).toBe(false);
    expect(vm.searchErrorMessage).toBeNull();
    expect(vm.maxBatchSize).toBe(100);
  });

  describe('results', () => {
    const entry = (id: string, status: BulkResultEntry['status']): BulkResultEntry => ({
      id,
      shortCode: 'NBWT',
      label: 'Warrant',
      status,
      parsedResult: null,
      resultPrompts: [],
      errorMessage: null
    });
    const withResults = (results: BulkResultEntry[]) =>
      ({
        bulkResulting: { ...state.bulkResulting, results }
      } as unknown as BulkResultingFeatureState);

    it('should get the searched hearing date', () => {
      const dated = {
        bulkResulting: { ...state.bulkResulting, filterOptions: { hearingDate: '2024-08-13' } }
      } as unknown as BulkResultingFeatureState;
      expect(getSearchedHearingDate(dated)).toBe('2024-08-13');
      expect(getSearchedHearingDate(state)).toBeNull();
    });

    it('should get the result definitions and their status', () => {
      const resultDefinitions = [{ id: 'd1', shortCode: 'NBWT', label: 'Warrant' }];
      const loaded = {
        bulkResulting: {
          ...state.bulkResulting,
          resultDefinitions,
          resultDefinitionsStatus: 'loaded'
        }
      } as unknown as BulkResultingFeatureState;
      expect(getBulkResultDefinitions(loaded)).toEqual(resultDefinitions);
      expect(getBulkResultDefinitionsStatus(loaded)).toBe('loaded');
      expect(getBulkResultDefinitionsStatus({} as BulkResultingFeatureState)).toBe('idle');
    });

    it.each([
      ['idle', null, true],
      ['loading', '2024-08-13', false],
      ['loaded', '2024-08-13', false],
      ['failed', '2024-08-13', true],
      ['loaded', '2024-08-12', true],
      ['loading', '2024-08-12', true]
    ])(
      'should read the result definitions when %p for %p: %p',
      (resultDefinitionsStatus, resultDefinitionsDate, expected) => {
        const withDefinitions = {
          bulkResulting: {
            ...state.bulkResulting,
            filterOptions: { hearingDate: '2024-08-13' },
            resultDefinitionsStatus,
            resultDefinitionsDate
          }
        } as unknown as BulkResultingFeatureState;
        expect(getShouldLoadBulkResultDefinitions(withDefinitions)).toBe(expected);
      }
    );

    it('should not read the result definitions without a hearing date', () => {
      expect(getShouldLoadBulkResultDefinitions(state)).toBe(false);
    });

    it('should get the results', () => {
      const results = [entry('r1', 'saved')];
      expect(getBulkResults(withResults(results))).toEqual(results);
      expect(getBulkResults({} as BulkResultingFeatureState)).toEqual([]);
    });

    it('should not allow Continue before a result is entered', () => {
      expect(getCanContinueWithResults(withResults([]))).toBe(false);
    });

    it('should allow Continue once every result is saved', () => {
      expect(
        getCanContinueWithResults(withResults([entry('r1', 'saved'), entry('r2', 'saved')]))
      ).toBe(true);
    });

    it.each(['unsaved', 'loading', 'failed'] as const)(
      'should not allow Continue while a result is %s',
      status => {
        expect(
          getCanContinueWithResults(withResults([entry('r1', 'saved'), entry('r2', status)]))
        ).toBe(false);
      }
    );
  });
});
