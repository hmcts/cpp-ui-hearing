import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Action } from '@ngrx/store';
import { Observable, of, Subject, throwError } from 'rxjs';
import { BulkResultingEffects } from '../bulk-resulting.effects';
import { BulkResultingActions } from '../../actions';
import { BulkResultingService } from '../../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../../results/core/services/notepad-parser.service';
import {
  BatchSubmission,
  BatchSubmitted,
  BulkResultingFilters,
  BulkResultingHearing,
  BulkResultingSearchResult,
  BulkResultingState
} from '../../../model';

describe('BulkResultingEffects: submission', () => {
  let actions$: Observable<Action>;
  let effects: BulkResultingEffects;
  let submitBatch: jest.Mock;
  let navigate: jest.Mock;
  let router: { navigate: jest.Mock; url: string };

  const submission = { bulkId: 'bulk-1', hearingIds: ['h1'] } as BatchSubmission;
  const batchSubmitted: BatchSubmitted = {
    bulkId: 'bulk-1',
    takenCount: 1,
    notTakenHearingIds: []
  };

  beforeEach(() => {
    submitBatch = jest.fn();
    navigate = jest.fn().mockResolvedValue(true);
    router = { navigate, url: '/bulk-resulting/warning' };
    TestBed.configureTestingModule({
      providers: [
        BulkResultingEffects,
        provideMockActions(() => actions$),
        provideMockStore(),
        { provide: BulkResultingService, useValue: { submitBatch } },
        { provide: NotepadParserService, useValue: {} },
        { provide: Router, useValue: router }
      ]
    });
    effects = TestBed.inject(BulkResultingEffects);
  });

  const run = (): Action[] => {
    const emitted: Action[] = [];
    effects.submitBulkBatch$.subscribe(action => emitted.push(action));
    return emitted;
  };

  it('should send the batch and give the accepted answer', () => {
    submitBatch.mockReturnValue(of(batchSubmitted));
    actions$ = of(BulkResultingActions.submitBulkBatch({ submission }));

    expect(run()).toEqual([BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })]);
    expect(submitBatch).toHaveBeenCalledWith(submission);
  });

  it('should give the status and problem of a refusal', () => {
    submitBatch.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: JSON.stringify({ status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1'] })
          })
      )
    );
    actions$ = of(BulkResultingActions.submitBulkBatch({ submission }));

    expect(run()).toEqual([
      BulkResultingActions.submitBulkBatchFailure({
        error: { status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1'] }
      })
    ]);
  });

  it('should give a 503 so the user can try again', () => {
    submitBatch.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: JSON.stringify({ code: 'DEPENDENCY_UNAVAILABLE' })
          })
      )
    );
    actions$ = of(BulkResultingActions.submitBulkBatch({ submission }));

    expect(run()).toEqual([
      BulkResultingActions.submitBulkBatchFailure({
        error: { status: 503, code: 'DEPENDENCY_UNAVAILABLE' }
      })
    ]);
  });

  it('should give status 0 when the answer cannot be read, so the same bulkId is resent', () => {
    submitBatch.mockReturnValue(throwError(() => new SyntaxError('bad')));
    actions$ = of(BulkResultingActions.submitBulkBatch({ submission }));

    expect(run()).toEqual([BulkResultingActions.submitBulkBatchFailure({ error: { status: 0 } })]);
  });

  it('should still send a batch after a refusal, so the user can try again', () => {
    const sends = new Subject<Action>();
    actions$ = sends;
    submitBatch
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })))
      .mockReturnValueOnce(of(batchSubmitted));
    const emitted = run();

    sends.next(BulkResultingActions.submitBulkBatch({ submission }));
    sends.next(BulkResultingActions.submitBulkBatch({ submission }));

    expect(submitBatch).toHaveBeenCalledTimes(2);
    expect(emitted).toEqual([
      BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } }),
      BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
    ]);
  });

  it('should ignore a second send while the first is unanswered', () => {
    const answer = new Subject<BatchSubmitted>();
    submitBatch.mockReturnValue(answer);
    actions$ = of(
      BulkResultingActions.submitBulkBatch({ submission }),
      BulkResultingActions.submitBulkBatch({ submission })
    );
    const emitted = run();

    answer.next(batchSubmitted);
    answer.complete();

    expect(submitBatch).toHaveBeenCalledTimes(1);
    expect(emitted).toEqual([BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })]);
  });

  // the reducer keeps the answer only when it was for the journey still in progress
  const keep = (kept: BatchSubmitted | null) =>
    TestBed.inject(MockStore).setState({ bulkResulting: { batchSubmitted: kept } });

  it('should go to Results submitted once the batch is accepted', () => {
    keep(batchSubmitted);
    actions$ = of(BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted }));
    effects.navigateOnBatchSubmitted$.subscribe();

    expect(navigate).toHaveBeenCalledWith(['/bulk-resulting/submitted']);
  });

  it('should stay put when the answer came after the user had started a new search', () => {
    keep(null);
    router.url = '/bulk-resulting';
    actions$ = of(BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted }));
    effects.navigateOnBatchSubmitted$.subscribe();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('should stay put when the user has left bulk resulting while the answer was coming', () => {
    keep(batchSubmitted);
    router.url = '/hearing-list';
    actions$ = of(BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted }));
    effects.navigateOnBatchSubmitted$.subscribe();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('should go to Results submitted from any step of bulk resulting', () => {
    keep(batchSubmitted);
    router.url = '/bulk-resulting/check';
    actions$ = of(BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted }));
    effects.navigateOnBatchSubmitted$.subscribe();

    expect(navigate).toHaveBeenCalledWith(['/bulk-resulting/submitted']);
  });

  describe('refreshing the search once a batch is accepted', () => {
    const filterOptions = {
      courtCentre: { id: 'court-1' },
      hearingDate: '2024-08-12',
      pageNumber: 1
    } as BulkResultingFilters;

    const refresh = (bulkResulting: Partial<BulkResultingState>): Action[] => {
      TestBed.inject(MockStore).setState({ bulkResulting });
      actions$ = of(BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted }));
      const emitted: Action[] = [];
      effects.refreshSearchOnBatchSubmitted$.subscribe(action => emitted.push(action));
      return emitted;
    };

    it('should ask an unanswered search again, so its earlier answer is dropped', () => {
      expect(
        refresh({
          batchSubmitted: null,
          filterOptions,
          pendingSearch: { filterOptions, resetSelection: true }
        })
      ).toEqual([
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: true })
      ]);
    });

    it('should refresh a search the user had moved on to, keeping its selection', () => {
      expect(
        refresh({ batchSubmitted: null, filterOptions, hasSearched: true, pendingSearch: null })
      ).toEqual([
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: false })
      ]);
    });

    it('should not search for an accepted journey, whose search runs again on going back', () => {
      expect(
        refresh({ batchSubmitted, filterOptions, hasSearched: true, pendingSearch: null })
      ).toEqual([]);
    });

    it('should not search when there is no search on screen', () => {
      expect(
        refresh({ batchSubmitted: null, filterOptions, hasSearched: false, pendingSearch: null })
      ).toEqual([]);
    });
  });

  it('should drop the answer of a search asked before the batch was accepted', () => {
    const staleAnswer = new Subject<BulkResultingSearchResult>();
    const freshAnswer = new Subject<BulkResultingSearchResult>();
    const getHearings = jest.fn().mockReturnValueOnce(staleAnswer).mockReturnValueOnce(freshAnswer);
    Object.assign(TestBed.inject(BulkResultingService), { getHearings });
    const search = BulkResultingActions.searchBulkResulting({
      filterOptions: {
        courtCentre: { id: 'court-1' },
        hearingDate: '2024-08-12'
      } as BulkResultingFilters,
      resetSelection: true
    });
    const searchActions = new Subject<Action>();
    actions$ = searchActions;
    const emitted: Action[] = [];
    effects.searchBulkResulting$.subscribe(action => emitted.push(action));

    searchActions.next(search);
    // asked again by refreshSearchOnBatchSubmitted$ when the 202 came
    searchActions.next(search);
    const answer = (hearingIds: string[]): BulkResultingSearchResult => ({
      hearings: hearingIds.map(id => ({ id } as BulkResultingHearing)),
      totalPages: 1,
      totalMatched: hearingIds.length,
      displayedCount: hearingIds.length,
      inFlightCount: 0
    });
    staleAnswer.next(answer(['h1', 'h5']));
    freshAnswer.next(answer(['h5']));

    expect(emitted).toEqual([
      BulkResultingActions.searchBulkResultingSuccess({
        result: answer(['h5']),
        filterOptions: search.filterOptions,
        resetSelection: true
      })
    ]);
  });

  it('should stay on the warning screen after a refusal', () => {
    actions$ = of(BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } }));
    effects.navigateOnBatchSubmitted$.subscribe();

    expect(navigate).not.toHaveBeenCalled();
  });
});
