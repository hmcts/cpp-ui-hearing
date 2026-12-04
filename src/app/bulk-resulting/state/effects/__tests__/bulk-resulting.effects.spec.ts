import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { Action } from '@ngrx/store';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, of, Subject, throwError } from 'rxjs';
import { BulkResultingEffects } from '../bulk-resulting.effects';
import { BulkResultingActions } from '../../actions';
import { BulkResultingService } from '../../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../../results/core/services/notepad-parser.service';
import { BulkParsedResult, BulkResultingHearing, BulkResultingSearchResult } from '../../../model';
import { ResolvedParsedResult } from '../../../../results/results.interfaces';
import { BULK_RESULT_ERROR_MESSAGES } from '../../../utils/bulk-result-definitions.helper';

describe('BulkResultingEffects', () => {
  let actions$: Observable<Action>;
  let effects: BulkResultingEffects;
  let bulkResultingService: {
    getHearings: jest.Mock;
    getConfig: jest.Mock;
    getResultDefinitions: jest.Mock;
  };
  let notepadParserService: { fetchParsedResultDefinition: jest.Mock };

  beforeEach(() => {
    bulkResultingService = {
      getHearings: jest.fn(),
      getConfig: jest.fn(),
      getResultDefinitions: jest.fn()
    };
    notepadParserService = { fetchParsedResultDefinition: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        BulkResultingEffects,
        provideMockActions(() => actions$),
        provideMockStore(),
        { provide: BulkResultingService, useValue: bulkResultingService },
        { provide: NotepadParserService, useValue: notepadParserService }
      ]
    });
    effects = TestBed.inject(BulkResultingEffects);
  });

  const searchResult: BulkResultingSearchResult = {
    hearings: [{ id: '1' } as BulkResultingHearing],
    totalPages: 3,
    totalMatched: 237,
    displayedCount: 100,
    inFlightCount: 2
  };

  it('should dispatch searchBulkResultingSuccess with the result returned by the service', done => {
    bulkResultingService.getHearings.mockReturnValue(of(searchResult));
    actions$ = of(BulkResultingActions.searchBulkResulting({ filterOptions: {} }));

    effects.searchBulkResulting$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.searchBulkResultingSuccess({ result: searchResult, filterOptions: {} })
      );
      done();
    });
  });

  it('should pass the filters and resetSelection through to the success action unchanged', done => {
    bulkResultingService.getHearings.mockReturnValue(of(searchResult));
    actions$ = of(
      BulkResultingActions.searchBulkResulting({ filterOptions: {}, resetSelection: false })
    );

    effects.searchBulkResulting$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.searchBulkResultingSuccess({
          result: searchResult,
          filterOptions: {},
          resetSelection: false
        })
      );
      done();
    });
  });

  it('should dispatch searchBulkResultingFailure with the status and code when the search fails', done => {
    bulkResultingService.getHearings.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            error: { status: 422, code: 'TOO_MANY_RESULTS' }
          })
      )
    );
    actions$ = of(
      BulkResultingActions.searchBulkResulting({ filterOptions: {}, resetSelection: true })
    );

    effects.searchBulkResulting$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.searchBulkResultingFailure({
          error: { status: 422, code: 'TOO_MANY_RESULTS' },
          resetSelection: true
        })
      );
      done();
    });
  });

  it('should not report an empty success when the service is unavailable', done => {
    bulkResultingService.getHearings.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503 }))
    );
    actions$ = of(BulkResultingActions.searchBulkResulting({ filterOptions: {} }));

    effects.searchBulkResulting$.subscribe(action => {
      expect(action.type).toBe(BulkResultingActions.searchBulkResultingFailure.type);
      done();
    });
  });

  it('should drop the answer of a search that is in flight when the filters are reset', () => {
    const response$ = new Subject<BulkResultingSearchResult>();
    const source$ = new Subject<Action>();
    bulkResultingService.getHearings.mockReturnValue(response$);
    actions$ = source$;
    const emitted: Action[] = [];
    effects.searchBulkResulting$.subscribe(action => emitted.push(action));

    source$.next(BulkResultingActions.searchBulkResulting({ filterOptions: {} }));
    source$.next(BulkResultingActions.resetBulkResulting());
    response$.next(searchResult);

    expect(emitted).toEqual([]);
  });

  describe('a page that no longer exists', () => {
    const emptyPage = (
      overrides: Partial<BulkResultingSearchResult>
    ): BulkResultingSearchResult => ({
      hearings: [],
      totalPages: 2,
      totalMatched: 150,
      displayedCount: 0,
      inFlightCount: 5,
      ...overrides
    });

    const run = (filterOptions: { pageNumber?: number }, answer: BulkResultingSearchResult) => {
      bulkResultingService.getHearings.mockReturnValue(of(answer));
      actions$ = of(
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: false })
      );
      const emitted: Action[] = [];
      effects.searchBulkResulting$.subscribe(action => emitted.push(action));
      return emitted;
    };

    it('should read the last page instead when the page asked for is past it', () => {
      expect(run({ pageNumber: 3 }, emptyPage({}))).toEqual([
        BulkResultingActions.searchBulkResulting({
          filterOptions: { pageNumber: 2 },
          resetSelection: false
        })
      ]);
    });

    it('should answer with the empty page when nothing matches at all', () => {
      const answer = emptyPage({ totalPages: 0, totalMatched: 0 });
      expect(run({ pageNumber: 3 }, answer)).toEqual([
        BulkResultingActions.searchBulkResultingSuccess({
          result: answer,
          filterOptions: { pageNumber: 3 },
          resetSelection: false
        })
      ]);
    });

    it('should not ask again for the last page when it is itself empty', () => {
      const answer = emptyPage({});
      expect(run({ pageNumber: 2 }, answer)).toEqual([
        BulkResultingActions.searchBulkResultingSuccess({
          result: answer,
          filterOptions: { pageNumber: 2 },
          resetSelection: false
        })
      ]);
    });
  });

  it('should dispatch loadBulkResultingConfigSuccess with the configured batch size', done => {
    bulkResultingService.getConfig.mockReturnValue(of({ maxBatchSize: 40 }));
    actions$ = of(BulkResultingActions.loadBulkResultingConfig());

    effects.loadBulkResultingConfig$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 40 })
      );
      done();
    });
  });

  it('should dispatch loadBulkResultingConfigFailure when the config cannot be read', done => {
    bulkResultingService.getConfig.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503 }))
    );
    actions$ = of(BulkResultingActions.loadBulkResultingConfig());

    effects.loadBulkResultingConfig$.subscribe(action => {
      expect(action).toEqual(BulkResultingActions.loadBulkResultingConfigFailure());
      done();
    });
  });

  it.each([{}, { maxBatchSize: 0 }, { maxBatchSize: 2.5 }, null])(
    'should dispatch loadBulkResultingConfigFailure when the batch size is not usable: %p',
    config => {
      bulkResultingService.getConfig.mockReturnValue(of(config));
      actions$ = of(BulkResultingActions.loadBulkResultingConfig());
      const emitted: Action[] = [];

      effects.loadBulkResultingConfig$.subscribe(action => emitted.push(action));

      expect(emitted).toEqual([BulkResultingActions.loadBulkResultingConfigFailure()]);
    }
  );

  describe('result definitions', () => {
    const resultDefinitions = [{ id: 'd1', shortCode: 'NBWT', label: 'Warrant' }];

    it('should read the result definitions for the hearing date', () => {
      bulkResultingService.getResultDefinitions.mockReturnValue(of(resultDefinitions));
      actions$ = of(BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' }));
      const emitted: Action[] = [];

      effects.loadBulkResultDefinitions$.subscribe(action => emitted.push(action));

      expect(bulkResultingService.getResultDefinitions).toHaveBeenCalledWith('2024-08-13');
      expect(emitted).toEqual([
        BulkResultingActions.loadBulkResultDefinitionsSuccess({ resultDefinitions })
      ]);
    });

    it('should report a failure when the result definitions cannot be read', () => {
      bulkResultingService.getResultDefinitions.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 500 }))
      );
      actions$ = of(BulkResultingActions.loadBulkResultDefinitions({ hearingDate: '2024-08-13' }));
      const emitted: Action[] = [];

      effects.loadBulkResultDefinitions$.subscribe(action => emitted.push(action));

      expect(emitted).toEqual([BulkResultingActions.loadBulkResultDefinitionsFailure()]);
    });
  });

  describe('adding a result', () => {
    const resultDefinition = { id: 'd1', shortCode: 'NBWT', label: 'Warrant' };
    const addAction = BulkResultingActions.addBulkResult({
      resultId: 'r1',
      resultDefinition,
      orderedDate: '2024-08-13'
    });
    const parsedResult = {
      resultDefinitionId: 'd1',
      shortCode: 'NBWT',
      label: 'Warrant',
      category: 'F',
      promptChoices: [],
      resolvedResultPrompts: []
    } as unknown as BulkParsedResult;

    const run = () => {
      const emitted: Action[] = [];
      effects.addBulkResult$.subscribe(action => emitted.push(action));
      return emitted;
    };

    it('should parse the result for the hearing date in the magistrates jurisdiction', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(of(parsedResult));
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultSuccess({ resultId: 'r1', parsedResult })
      ]);
      expect(notepadParserService.fetchParsedResultDefinition).toHaveBeenCalledWith(
        { orderedDate: '2024-08-13', shortCode: 'NBWT' },
        'MAGISTRATES'
      );
    });

    it('should refuse a result that needs a mandatory child result', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of({
          ...parsedResult,
          childResultDefinitions: [{ code: 'c', shortCode: 'NHMC', ruleType: 'mandatory' }]
        })
      );
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultFailure({
          resultId: 'r1',
          errorMessage: BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
        })
      ]);
    });

    it('should refuse a result whose definition has no category', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of({ ...parsedResult, category: undefined })
      );
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultFailure({
          resultId: 'r1',
          errorMessage: BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
        })
      ]);
    });

    it('should refuse a short code that reference data does not resolve', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of({ originalText: 'NBWT', unresolvedParts: [] })
      );
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultFailure({
          resultId: 'r1',
          errorMessage: BULK_RESULT_ERROR_MESSAGES.NOT_FOUND
        })
      ]);
    });

    it('should refuse a result the parser resolves to another result definition', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of({ ...parsedResult, resultDefinitionId: 'other', label: 'Another result' })
      );
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultFailure({
          resultId: 'r1',
          errorMessage: BULK_RESULT_ERROR_MESSAGES.NOT_FOUND
        })
      ]);
    });

    it('should report the service as unavailable when the parse fails', () => {
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        throwError(() => new Error('parse failed'))
      );
      actions$ = of(addAction);

      expect(run()).toEqual([
        BulkResultingActions.parseBulkResultFailure({
          resultId: 'r1',
          errorMessage: BULK_RESULT_ERROR_MESSAGES.UNAVAILABLE
        })
      ]);
    });

    it('should parse each result added without cancelling one still loading', () => {
      const first = new Subject<ResolvedParsedResult>();
      const second = new Subject<ResolvedParsedResult>();
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(first)
        .mockReturnValueOnce(second);
      const secondAdd = BulkResultingActions.addBulkResult({
        resultId: 'r2',
        resultDefinition: { id: 'd2', shortCode: 'TEXT', label: 'Text' },
        orderedDate: '2024-08-13'
      });
      actions$ = of(addAction, secondAdd);
      const emitted = run();

      second.next({ ...parsedResult, resultDefinitionId: 'd2', shortCode: 'TEXT' });
      first.next(parsedResult);

      expect(emitted.map(action => (action as unknown as { resultId: string }).resultId)).toEqual([
        'r2',
        'r1'
      ]);
    });
  });
});
