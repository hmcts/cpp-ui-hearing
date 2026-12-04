import {
  getSelectedHearingIds,
  getSelectedHearings,
  getBulkResultingVM,
  getHasSearched,
  getParsedActionResult,
  getParseActionError,
  getParsedActionPrompts,
  getInFlightCount,
  getMaxBatchSize,
  getSearchErrorMessage
} from '../bulk-resulting.selectors';
import { SEARCH_ERROR_MESSAGES } from '../../../utils/bulk-resulting.helper';
import { BulkResultingFeatureState } from '../../bulk-resulting.state';
import { BulkResultingHearing } from '../../../model';
import {
  DraftResultPrompt,
  PromptChoice,
  ResolvedParsedResult
} from '../../../../results/results.interfaces';

describe('bulkResultingSelectors', () => {
  const hearing = {
    id: '1',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1',
    failedToShare: false
  } as BulkResultingHearing;

  const parsedResult = { resultDefinitionId: '1', label: 'NBWT' } as ResolvedParsedResult;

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
      parsedActionResult: parsedResult,
      parseActionError: 'parse failed',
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

  it('should get the parsed action result', () => {
    expect(getParsedActionResult(state)).toEqual(parsedResult);
  });

  it('should get the parse action error', () => {
    expect(getParseActionError(state)).toBe('parse failed');
  });

  it('should get the promptChoices and resultPrompts from a resolved parsed result', () => {
    const promptChoices = [{ promptRef: 'ref-1', type: 'TXT' }] as PromptChoice[];
    const resolvedResultPrompts = [
      { promptRef: 'ref-1', value: 'some value' }
    ] as DraftResultPrompt[];
    const resolvedState = {
      bulkResulting: {
        ...state.bulkResulting,
        parsedActionResult: {
          resultDefinitionId: '1',
          label: 'NBWT',
          promptChoices,
          resolvedResultPrompts
        }
      }
    } as unknown as BulkResultingFeatureState;

    expect(getParsedActionPrompts(resolvedState)).toEqual({
      promptChoices,
      resultPrompts: resolvedResultPrompts
    });
  });

  it('should return empty promptChoices and resultPrompts when the parsed result is unresolved', () => {
    const unresolvedState = {
      bulkResulting: {
        ...state.bulkResulting,
        parsedActionResult: { originalText: 'NBWT', unresolvedParts: [] }
      }
    } as unknown as BulkResultingFeatureState;

    expect(getParsedActionPrompts(unresolvedState)).toEqual({
      promptChoices: [],
      resultPrompts: []
    });
  });
});
