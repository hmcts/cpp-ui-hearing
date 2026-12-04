import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';
import { provideMockStore } from '@ngrx/store/testing';
import { Observable } from 'rxjs';
import { hasBatchSubmittedGuard, hasBulkResultsGuard } from '../bulk-resulting-steps.guard';
import { OrganisationUnit } from '@cpp/reference-data';
import { BulkResultingFeatureState, initialState } from '../../state/bulk-resulting.state';
import { BulkResultingActions } from '../../state/actions';
import { bulkResultingReducer } from '../../state/reducers/bulk-resulting.reducer';
import { BatchSubmission, BatchSubmitted, BulkResultEntry, BulkResultingState } from '../../model';

describe('bulk resulting step guards', () => {
  const run = (
    guard: CanActivateFn,
    bulkResulting: Partial<BulkResultingState>
  ): Observable<boolean | UrlTree> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockStore({
          initialState: { bulkResulting } as unknown as BulkResultingFeatureState
        })
      ]
    });
    return TestBed.runInInjectionContext(
      () =>
        guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<
          boolean | UrlTree
        >
    );
  };

  const url = (result: boolean | UrlTree) => TestBed.inject(Router).serializeUrl(result as UrlTree);

  const saved = { id: 'r1', status: 'saved' } as BulkResultEntry;
  const unsaved = { id: 'r2', status: 'unsaved' } as BulkResultEntry;

  describe('hasBulkResultsGuard', () => {
    it('should allow the step with selected cases and saved results', done => {
      run(hasBulkResultsGuard, { selectedHearingIds: ['h1'], results: [saved] }).subscribe(
        result => {
          expect(result).toBe(true);
          done();
        }
      );
    });

    it('should send the user back to the search screen when nothing is selected', done => {
      run(hasBulkResultsGuard, { selectedHearingIds: [], results: [saved] }).subscribe(result => {
        expect(url(result)).toBe('/bulk-resulting');
        done();
      });
    });

    it('should send the user back to the results screen when a result is not saved', done => {
      run(hasBulkResultsGuard, { selectedHearingIds: ['h1'], results: [saved, unsaved] }).subscribe(
        result => {
          expect(url(result)).toBe('/bulk-resulting/result-selected-hearings');
          done();
        }
      );
    });

    it('should not reopen Check your selection or the warning screen after a 202', done => {
      const submitted = bulkResultingReducer(
        {
          ...initialState,
          filterOptions: {
            ...initialState.filterOptions,
            courtCentre: { id: 'court-1' } as OrganisationUnit,
            hearingDate: '2024-08-13'
          },
          selectedHearingIds: ['h1'],
          results: [saved],
          bulkId: 'bulk-1',
          submitStatus: 'submitting',
          pendingBatch: {
            submission: { bulkId: 'bulk-1', hearingIds: ['h1'] } as BatchSubmission,
            results: [{ shortCode: saved.shortCode, label: saved.label }]
          }
        },
        BulkResultingActions.submitBulkBatchSuccess({
          batchSubmitted: { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] }
        })
      );
      run(hasBulkResultsGuard, submitted).subscribe(result => {
        expect(url(result)).toBe('/bulk-resulting');
        done();
      });
    });

    it('should send the user back to the results screen when there is no result', done => {
      run(hasBulkResultsGuard, { selectedHearingIds: ['h1'], results: [] }).subscribe(result => {
        expect(url(result)).toBe('/bulk-resulting/result-selected-hearings');
        done();
      });
    });
  });

  describe('hasBatchSubmittedGuard', () => {
    it('should allow Results submitted once the batch is accepted', done => {
      run(hasBatchSubmittedGuard, {
        batchSubmitted: { bulkId: 'b', takenCount: 1, notTakenHearingIds: [] } as BatchSubmitted
      }).subscribe(result => {
        expect(result).toBe(true);
        done();
      });
    });

    it('should send the user back to the search screen without an accepted batch', done => {
      run(hasBatchSubmittedGuard, { batchSubmitted: null }).subscribe(result => {
        expect(url(result)).toBe('/bulk-resulting');
        done();
      });
    });
  });
});
