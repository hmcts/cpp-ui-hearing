import {
  getSelectedHearingIds,
  getSelectedHearings,
  getBulkResultingVM,
  getHasSearched,
  getParsedActionResult,
  getParseActionError,
  getParsedActionPrompts
} from '../bulk-resulting.selectors';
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
    courtRoomName: 'Courtroom 1'
  } as BulkResultingHearing;

  const parsedResult = { resultDefinitionId: '1', label: 'NBWT' } as ResolvedParsedResult;

  const state = {
    bulkResulting: {
      filterOptions: {},
      hearings: [hearing],
      hearingsById: { '1': hearing },
      totalMatched: 237,
      selectedHearingIds: ['1'],
      parsedActionResult: parsedResult,
      parseActionError: 'parse failed',
      hasSearched: true
    }
  } as unknown as BulkResultingFeatureState;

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

  it('should get hasSearched', () => {
    expect(getHasSearched(state)).toBe(true);
  });

  it('should group hearings into sections for the view model', () => {
    const vm = getBulkResultingVM(state);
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
    const vm = getBulkResultingVM({} as BulkResultingFeatureState);
    expect(vm.totalNumber).toBe(0);
    expect(vm.hasSearched).toBe(false);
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
