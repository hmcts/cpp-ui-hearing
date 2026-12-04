import { Action } from '@ngrx/store';
import { bulkResultingReducer } from '../bulk-resulting.reducer';
import { BulkResultingActions } from '../../actions';
import { initialState } from '../../bulk-resulting.state';
import {
  BulkParsedResult,
  BulkResultDefinition,
  BulkResultingHearing,
  BulkResultingSearchResult,
  BulkResultingState,
  DEFAULT_MAX_BATCH_SIZE
} from '../../../model';
import { DraftResultPrompt, PromptChoice } from '../../../../results/results.interfaces';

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
});

describe('bulkResultingReducer: a search for new filters', () => {
  const run = (state: BulkResultingState, ...actions: Action[]): BulkResultingState =>
    actions.reduce((next, action) => bulkResultingReducer(next, action), state);

  const filtersA = { hearingDate: '2024-08-13', pageNumber: 1 };
  const filtersB = { hearingDate: '2024-08-12', pageNumber: 1 };

  // two pages of the search for filters A, with a case selected on each
  const searchedState = (): BulkResultingState =>
    run(
      initialState,
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersA, resetSelection: true }),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([hearing], { totalPages: 2 }),
        filterOptions: filtersA,
        resetSelection: true
      }),
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true }),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '2' } as BulkResultingHearing], { totalPages: 2 }),
        filterOptions: { ...filtersA, pageNumber: 2 },
        resetSelection: false
      }),
      BulkResultingActions.setHearingsSelection({ hearingIds: ['2'], selected: true })
    );

  it('should clear the earlier rows and selection as soon as it is made', () => {
    const state = run(
      searchedState(),
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersB, resetSelection: true })
    );
    expect(state.filterOptions).toEqual(filtersB);
    expect(state.hearings).toEqual([]);
    expect(state.hearingsById).toEqual({});
    expect(state.totalPages).toBe(0);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.hasSearched).toBe(false);
    expect(state.replacingSearch).toBe(true);
  });

  it('should not select anything until it answers', () => {
    const state = run(
      searchedState(),
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersB, resetSelection: true }),
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: true })
    );
    expect(state.selectedHearingIds).toEqual([]);
  });

  it('should start afresh when a page answer for the earlier search takes its place', () => {
    const state = run(
      searchedState(),
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersB, resetSelection: true }),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '3' } as BulkResultingHearing]),
        filterOptions: { ...filtersA, pageNumber: 2 },
        resetSelection: false
      })
    );
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.hearingsById).toEqual({ '3': { id: '3' } });
    expect(state.replacingSearch).toBe(false);
  });

  it('should allow selection again once it answers', () => {
    const state = run(
      searchedState(),
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersB, resetSelection: true }),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([{ id: '9' } as BulkResultingHearing]),
        filterOptions: filtersB,
        resetSelection: true
      }),
      BulkResultingActions.setHearingsSelection({ hearingIds: ['9'], selected: true })
    );
    expect(state.replacingSearch).toBe(false);
    expect(state.hasSearched).toBe(true);
    expect(state.selectedHearingIds).toEqual(['9']);
  });

  it('should show no results when it fails, even if a page change took its place', () => {
    const state = run(
      searchedState(),
      BulkResultingActions.searchBulkResulting({ filterOptions: filtersB, resetSelection: true }),
      BulkResultingActions.searchBulkResultingFailure({
        error: { status: 503 },
        resetSelection: false
      })
    );
    expect(state.replacingSearch).toBe(false);
    expect(state.hasSearched).toBe(false);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.searchError).toEqual({ status: 503 });
  });

  it('should keep the rows and selection on screen while a page change loads', () => {
    const before = searchedState();
    const state = run(
      before,
      BulkResultingActions.searchBulkResulting({
        filterOptions: { ...filtersA, pageNumber: 1 },
        resetSelection: false
      })
    );
    expect(state.hearings).toBe(before.hearings);
    expect(state.selectedHearingIds).toEqual(['1', '2']);
    expect(state.replacingSearch).toBe(false);
  });
});

describe('bulkResultingReducer results', () => {
  const nbwt: BulkResultDefinition = { id: 'def-nbwt', shortCode: 'NBWT', label: 'Warrant' };
  const textResult: BulkResultDefinition = { id: 'def-text', shortCode: 'TEXT', label: 'Text' };
  const promptChoice = { promptRef: 'courthouse', type: 'FIXL' } as PromptChoice;
  const parsedNbwt = {
    resultDefinitionId: 'def-nbwt',
    shortCode: 'NBWT',
    label: 'Warrant not backed for bail',
    category: 'F',
    promptChoices: [promptChoice],
    resolvedResultPrompts: []
  } as unknown as BulkParsedResult;
  const prompts = [{ promptRef: 'courthouse', value: 'Court' } as DraftResultPrompt];

  const add = (state: BulkResultingState, resultId: string, resultDefinition = nbwt) =>
    bulkResultingReducer(
      state,
      BulkResultingActions.addBulkResult({
        resultId,
        resultDefinition,
        orderedDate: '2024-08-13'
      })
    );

  const addParsed = (state: BulkResultingState, resultId: string) =>
    bulkResultingReducer(
      add(state, resultId),
      BulkResultingActions.parseBulkResultSuccess({ resultId, parsedResult: parsedNbwt })
    );

  it('should start with no results and no result definitions', () => {
    expect(initialState.results).toEqual([]);
    expect(initialState.resultDefinitions).toEqual([]);
    expect(initialState.resultDefinitionsStatus).toBe('idle');
  });

  it('should store the result definitions once loaded', () => {
    const loading = bulkResultingReducer(
      initialState,
      BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' })
    );
    expect(loading.resultDefinitionsStatus).toBe('loading');
    expect(loading.resultDefinitionsDate).toBe('2024-08-13');

    const loaded = bulkResultingReducer(
      loading,
      BulkResultingActions.loadBulkResultDefinitionsSuccess({ resultDefinitions: [nbwt] })
    );
    expect(loaded.resultDefinitions).toEqual([nbwt]);
    expect(loaded.resultDefinitionsStatus).toBe('loaded');
  });

  it('should mark the result definitions as failed when they cannot be read', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.loadBulkResultDefinitionsFailure()
    );
    expect(state.resultDefinitions).toEqual([]);
    expect(state.resultDefinitionsStatus).toBe('failed');
  });

  it('should add a result as loading while its prompts are read', () => {
    const state = add(initialState, 'r1');
    expect(state.results).toEqual([
      {
        id: 'r1',
        shortCode: 'NBWT',
        label: 'Warrant',
        status: 'loading',
        parsedResult: null,
        resultPrompts: [],
        errorMessage: null
      }
    ]);
  });

  it('should keep several results in the order they were added', () => {
    const state = add(add(initialState, 'r1'), 'r2', textResult);
    expect(state.results.map(r => r.id)).toEqual(['r1', 'r2']);
  });

  it('should leave a parsed result with prompts unsaved until its details are saved', () => {
    const state = addParsed(initialState, 'r1');
    expect(state.results[0]).toEqual(
      expect.objectContaining({
        status: 'unsaved',
        parsedResult: parsedNbwt,
        label: 'Warrant not backed for bail',
        resultPrompts: []
      })
    );
  });

  it('should treat a parsed result without prompts as saved', () => {
    const state = bulkResultingReducer(
      add(initialState, 'r1'),
      BulkResultingActions.parseBulkResultSuccess({
        resultId: 'r1',
        parsedResult: { ...parsedNbwt, promptChoices: [] }
      })
    );
    expect(state.results[0].status).toBe('saved');
  });

  it('should mark a result as failed with the reason', () => {
    const state = bulkResultingReducer(
      add(initialState, 'r1'),
      BulkResultingActions.parseBulkResultFailure({ resultId: 'r1', errorMessage: 'cannot use' })
    );
    expect(state.results[0]).toEqual(
      expect.objectContaining({ status: 'failed', errorMessage: 'cannot use', parsedResult: null })
    );
  });

  it('should ignore the parse answer for a result deleted while it was loading', () => {
    const deleted = bulkResultingReducer(
      add(initialState, 'r1'),
      BulkResultingActions.deleteBulkResult({ resultId: 'r1' })
    );
    const state = bulkResultingReducer(
      deleted,
      BulkResultingActions.parseBulkResultSuccess({ resultId: 'r1', parsedResult: parsedNbwt })
    );
    expect(state.results).toEqual([]);
    expect(state).toBe(deleted);
  });

  it('should save the prompt values of a result', () => {
    const state = bulkResultingReducer(
      addParsed(initialState, 'r1'),
      BulkResultingActions.saveBulkResultPrompts({ resultId: 'r1', resultPrompts: prompts })
    );
    expect(state.results[0]).toEqual(
      expect.objectContaining({ status: 'saved', resultPrompts: prompts })
    );
  });

  it('should not save prompt values for a result that has not been parsed', () => {
    const state = bulkResultingReducer(
      add(initialState, 'r1'),
      BulkResultingActions.saveBulkResultPrompts({ resultId: 'r1', resultPrompts: prompts })
    );
    expect(state.results[0].status).toBe('loading');
  });

  it('should reopen a saved result for change, keeping its values', () => {
    const saved = bulkResultingReducer(
      addParsed(initialState, 'r1'),
      BulkResultingActions.saveBulkResultPrompts({ resultId: 'r1', resultPrompts: prompts })
    );
    const state = bulkResultingReducer(
      saved,
      BulkResultingActions.editBulkResult({ resultId: 'r1' })
    );
    expect(state.results[0]).toEqual(
      expect.objectContaining({ status: 'unsaved', resultPrompts: prompts })
    );
  });

  it('should delete only the result asked for (CRA-397 AC3)', () => {
    const state = bulkResultingReducer(
      add(add(initialState, 'r1'), 'r2', textResult),
      BulkResultingActions.deleteBulkResult({ resultId: 'r1' })
    );
    expect(state.results.map(r => r.id)).toEqual(['r2']);
  });

  it('should keep the results when a case is removed from the selection (CRA-397 AC2)', () => {
    const selected = bulkResultingReducer(
      addParsed(initialState, 'r1'),
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1', '2'], selected: true })
    );
    const state = bulkResultingReducer(
      selected,
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
    expect(state.selectedHearingIds).toEqual(['2']);
    expect(state.results).toEqual(selected.results);
  });

  it('should keep the results when the search screen refreshes the last search', () => {
    const state = bulkResultingReducer(
      addParsed(initialState, 'r1'),
      BulkResultingActions.searchBulkResultingSuccess({
        result: result([hearing]),
        resetSelection: false
      })
    );
    expect(state.results).toHaveLength(1);
  });

  it('should clear the results and result definitions on a new search', () => {
    const loaded = bulkResultingReducer(
      bulkResultingReducer(
        addParsed(initialState, 'r1'),
        BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' })
      ),
      BulkResultingActions.loadBulkResultDefinitionsSuccess({ resultDefinitions: [nbwt] })
    );
    const state = bulkResultingReducer(
      loaded,
      BulkResultingActions.searchBulkResultingSuccess({ result: result([hearing]) })
    );
    expect(state.results).toEqual([]);
    expect(state.resultDefinitions).toEqual([]);
    expect(state.resultDefinitionsStatus).toBe('idle');
    expect(state.resultDefinitionsDate).toBeNull();
  });

  it('should clear the results on reset', () => {
    const state = bulkResultingReducer(
      addParsed(initialState, 'r1'),
      BulkResultingActions.resetBulkResulting()
    );
    expect(state.results).toEqual([]);
  });
});
