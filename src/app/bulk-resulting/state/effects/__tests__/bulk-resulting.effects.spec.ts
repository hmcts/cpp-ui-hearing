import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Action } from '@ngrx/store';
import { Observable, of, throwError } from 'rxjs';
import { BulkResultingEffects } from '../bulk-resulting.effects';
import { BulkResultingActions } from '../../actions';
import { BulkResultingService } from '../../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../../results/core/services/notepad-parser.service';
import { BulkResultingHearing } from '../../../model';
import { ResolvedParsedResult } from '../../../../results/results.interfaces';

describe('BulkResultingEffects', () => {
  let actions$: Observable<Action>;
  let effects: BulkResultingEffects;
  let bulkResultingService: { getHearings: jest.Mock };
  let notepadParserService: { fetchParsedResultDefinition: jest.Mock };

  beforeEach(() => {
    bulkResultingService = { getHearings: jest.fn() };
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

  it('should dispatch searchBulkResultingSuccess with the hearings, totalPages and totalMatched returned by the service', done => {
    const hearings = [{ id: '1' }] as BulkResultingHearing[];
    bulkResultingService.getHearings.mockReturnValue(
      of({ hearings, totalPages: 3, totalMatched: 237 })
    );
    actions$ = of(BulkResultingActions.searchBulkResulting({ filterOptions: {} }));

    effects.searchBulkResulting$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.searchBulkResultingSuccess({
          hearings,
          totalPages: 3,
          totalMatched: 237
        })
      );
      done();
    });
  });

  it('should pass resetSelection through to the success action unchanged', done => {
    const hearings = [{ id: '1' }] as BulkResultingHearing[];
    bulkResultingService.getHearings.mockReturnValue(of({ hearings, totalPages: 3 }));
    actions$ = of(
      BulkResultingActions.searchBulkResulting({ filterOptions: {}, resetSelection: false })
    );

    effects.searchBulkResulting$.subscribe(action => {
      expect(action).toEqual(
        BulkResultingActions.searchBulkResultingSuccess({
          hearings,
          totalPages: 3,
          resetSelection: false
        })
      );
      done();
    });
  });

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
