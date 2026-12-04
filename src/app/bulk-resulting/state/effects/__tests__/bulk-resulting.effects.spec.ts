import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Action } from '@ngrx/store';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, of, Subject, throwError } from 'rxjs';
import { BulkResultingEffects } from '../bulk-resulting.effects';
import { BulkResultingActions } from '../../actions';
import { BulkResultingService } from '../../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../../results/core/services/notepad-parser.service';
import { BulkResultingHearing, BulkResultingSearchResult } from '../../../model';
import { ResolvedParsedResult } from '../../../../results/results.interfaces';

describe('BulkResultingEffects', () => {
  let actions$: Observable<Action>;
  let effects: BulkResultingEffects;
  let bulkResultingService: { getHearings: jest.Mock; getConfig: jest.Mock };
  let notepadParserService: { fetchParsedResultDefinition: jest.Mock };

  beforeEach(() => {
    bulkResultingService = { getHearings: jest.fn(), getConfig: jest.fn() };
    notepadParserService = { fetchParsedResultDefinition: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        BulkResultingEffects,
        provideMockActions(() => actions$),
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

  it('should dispatch parseActionCodeSuccess with the parsed result returned by the service', done => {
    const parsedResult = { resultDefinitionId: '1', label: 'NBWT' } as ResolvedParsedResult;
    notepadParserService.fetchParsedResultDefinition.mockReturnValue(of(parsedResult));
    actions$ = of(BulkResultingActions.parseActionCode({ actionCode: 'NBWT' }));

    effects.parseActionCode$.subscribe(action => {
      expect(action).toEqual(BulkResultingActions.parseActionCodeSuccess({ parsedResult }));
      done();
    });
  });

  it('should dispatch parseActionCodeFailure when the service errors', done => {
    notepadParserService.fetchParsedResultDefinition.mockReturnValue(
      throwError(() => new Error('parse failed'))
    );
    actions$ = of(BulkResultingActions.parseActionCode({ actionCode: 'NBWT' }));

    effects.parseActionCode$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.parseActionCodeFailure({ error: 'parse failed' })
      );
      done();
    });
  });
});
