import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { SchedulingService } from '@cpp/scheduling';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { bulkResultingConfigGuard } from '../bulk-result-enforcement-config.guard';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

describe('bulkResultingConfigGuard', () => {
  let store: InstanceType<typeof BulkResultEnforcementStore>;

  let getConfig: jest.Mock;
  let navigateByUrl: jest.Mock;

  beforeEach(() => {
    getConfig = jest.fn();
    navigateByUrl = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: { getConfig }
        },
        {
          provide: Router,
          useValue: { navigateByUrl }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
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
      () => bulkResultingConfigGuard(snapshot, undefined as never) as Observable<boolean>
    );

  it('should resolve to true when config already exists in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getConfig.mockReturnValue(of({ maxBatchSize: 100 }));
    store.loadConfig().subscribe();
    getConfig.mockClear();

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(getConfig).not.toHaveBeenCalled();
    });
  });

  it('should resolve to true after fetching config from the server when not found in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getConfig.mockReturnValue(of({ maxBatchSize: 100 }));

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.maxBatchSize()).toBe(100);
    });
  });

  it('should reject the activation when there is an error fetching the config', () => {
    expect.assertions(2);
    const error = new HttpErrorResponse({ status: 500 });
    const snapshot = createSnapshot('/error-page');

    getConfig.mockReturnValue(throwError(() => error));

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(false);
      expect(navigateByUrl).toHaveBeenCalledWith('/error-page');
    });
  });
});
