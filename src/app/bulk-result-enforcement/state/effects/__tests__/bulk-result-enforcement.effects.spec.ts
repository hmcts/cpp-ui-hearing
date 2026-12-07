import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Action } from '@ngrx/store';
import { Observable, of } from 'rxjs';
import { BulkResultEnforcementEffects } from '../bulk-result-enforcement.effects';
import { BulkResultEnforcementActions } from '../../actions';
import { BulkResultEnforcementService } from '../../../services/bulk-result-enforcement.service';
import { BulkResultEnforcementHearing } from '../../../model';

describe('BulkResultEnforcementEffects', () => {
  let actions$: Observable<Action>;
  let effects: BulkResultEnforcementEffects;
  let bulkResultEnforcementService: { getHearings: jest.Mock };

  beforeEach(() => {
    bulkResultEnforcementService = { getHearings: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementEffects,
        provideMockActions(() => actions$),
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService }
      ]
    });
    effects = TestBed.inject(BulkResultEnforcementEffects);
  });

  it('should dispatch searchBulkResultEnforcementSuccess with the hearings, totalPages and totalMatched returned by the service', done => {
    const hearings = [{ id: '1' }] as BulkResultEnforcementHearing[];
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ hearings, totalPages: 3, totalMatched: 237 })
    );
    actions$ = of(BulkResultEnforcementActions.searchBulkResultEnforcement({ filterOptions: {} }));

    effects.searchBulkResultEnforcement$.subscribe(action => {
      expect(action).toEqual(
        BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
          hearings,
          totalPages: 3,
          totalMatched: 237
        })
      );
      done();
    });
  });

  it('should pass resetSelection through to the success action unchanged', done => {
    const hearings = [{ id: '1' }] as BulkResultEnforcementHearing[];
    bulkResultEnforcementService.getHearings.mockReturnValue(of({ hearings, totalPages: 3 }));
    actions$ = of(
      BulkResultEnforcementActions.searchBulkResultEnforcement({
        filterOptions: {},
        resetSelection: false
      })
    );

    effects.searchBulkResultEnforcement$.subscribe(action => {
      expect(action).toEqual(
        BulkResultEnforcementActions.searchBulkResultEnforcementSuccess({
          hearings,
          totalPages: 3,
          resetSelection: false
        })
      );
      done();
    });
  });
});
