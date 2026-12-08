import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router } from '@angular/router';
import { ActionReducerMap, provideStore, Store } from '@ngrx/store';
import { of, throwError } from 'rxjs';
import { RotaBusinessType } from '@cpp/reference-data';
import { BulkResultEnforcementBusinessTypesGuard } from '../bulk-result-enforcement-business-types.guard';
import { BulkResultEnforcementActions } from '../../actions';
import { bulkResultEnforcementReducer } from '../../reducers';
import { BulkResultEnforcementState } from '../../../model';
import { BulkResultEnforcementService } from '../../../services/bulk-result-enforcement.service';

describe('BulkResultEnforcementBusinessTypesGuard', () => {
  let guard: BulkResultEnforcementBusinessTypesGuard;
  let store: Store<{ bulkResultEnforcement: BulkResultEnforcementState }>;

  let getBusinessTypes: jest.Mock;
  let navigateByUrl: jest.Mock;

  const businessType = { typeCode: 'TRI', typeDescription: 'Trial' } as RotaBusinessType;

  beforeEach(() => {
    getBusinessTypes = jest.fn();
    navigateByUrl = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        provideStore(
          {
            bulkResultEnforcement: bulkResultEnforcementReducer
          } as ActionReducerMap<{ bulkResultEnforcement: BulkResultEnforcementState }>,
          {
            runtimeChecks: {}
          }
        ),
        provideRouter([]),
        BulkResultEnforcementBusinessTypesGuard,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getBusinessTypes
          }
        },
        {
          provide: Router,
          useValue: {
            navigateByUrl
          }
        }
      ],
      teardown: { destroyAfterEach: false }
    });

    guard = TestBed.inject(BulkResultEnforcementBusinessTypesGuard);
    store = TestBed.inject(Store);

    jest.spyOn(store, 'dispatch');
  });

  const createSnapshot = (referenceDataErrorRedirectTo = '') => {
    const snapshot = new ActivatedRouteSnapshot();
    snapshot.data = { referenceDataErrorRedirectTo };
    return snapshot;
  };

  it('should resolve to true when business types already exist in the store', () => {
    expect.assertions(1);
    const snapshot = createSnapshot();

    store.dispatch(
      BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess({
        businessTypes: [businessType]
      })
    );

    guard.canActivate(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
    });
  });

  it('should resolve to true after fetching business types from the server when not found in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getBusinessTypes.mockReturnValue(of([businessType]));

    guard.canActivate(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.dispatch).toHaveBeenCalledWith(
        BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess({
          businessTypes: [businessType]
        })
      );
    });
  });

  it('should reject the activation when there is an error fetching the business types', () => {
    expect.assertions(2);
    const error = new HttpErrorResponse({ status: 500 });
    const snapshot = createSnapshot('/error-page');

    getBusinessTypes.mockReturnValue(throwError(error));

    guard.canActivate(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(false);
      expect(navigateByUrl).toHaveBeenCalledWith('/error-page');
    });
  });
});
