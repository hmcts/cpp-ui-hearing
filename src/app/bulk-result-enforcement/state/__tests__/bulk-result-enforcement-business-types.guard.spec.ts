import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { RotaBusinessType } from '@cpp/reference-data';
import { AppConfigService } from '../../../config';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { bulkResultEnforcementBusinessTypesGuard } from '../bulk-result-enforcement-business-types.guard';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

describe('bulkResultEnforcementBusinessTypesGuard', () => {
  let store: InstanceType<typeof BulkResultEnforcementStore>;

  let getBusinessTypes: jest.Mock;
  let navigateByUrl: jest.Mock;

  const businessType = { typeCode: 'TRI', typeDescription: 'Trial' } as RotaBusinessType;

  beforeEach(() => {
    getBusinessTypes = jest.fn();
    navigateByUrl = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getBusinessTypes }
        },
        {
          provide: Router,
          useValue: { navigateByUrl }
        },
        { provide: AppConfigService, useValue: { bulkResultEnforcementMaxSelection: 100 } },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(BulkResultEnforcementStore);
  });

  const createSnapshot = (referenceDataErrorRedirectTo = '') => {
    const snapshot = new ActivatedRouteSnapshot();
    snapshot.data = { referenceDataErrorRedirectTo };
    return snapshot;
  };

  const runGuard = (snapshot: ActivatedRouteSnapshot): Observable<boolean> =>
    TestBed.runInInjectionContext(
      () =>
        bulkResultEnforcementBusinessTypesGuard(snapshot, undefined as never) as Observable<boolean>
    );

  it('should resolve to true when business types already exist in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getBusinessTypes.mockReturnValue(of([businessType]));
    store.loadBusinessTypes().subscribe();
    getBusinessTypes.mockClear();

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(getBusinessTypes).not.toHaveBeenCalled();
    });
  });

  it('should resolve to true after fetching business types from the server when not found in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getBusinessTypes.mockReturnValue(of([businessType]));

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.businessTypes()).toEqual([businessType]);
    });
  });

  it('should reject the activation when there is an error fetching the business types', () => {
    expect.assertions(2);
    const error = new HttpErrorResponse({ status: 500 });
    const snapshot = createSnapshot('/error-page');

    getBusinessTypes.mockReturnValue(throwError(() => error));

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(false);
      expect(navigateByUrl).toHaveBeenCalledWith('/error-page');
    });
  });
});
