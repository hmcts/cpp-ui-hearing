import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { SchedulingService } from '@cpp/scheduling';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultEnforcementResultDefinition } from '../../model';
import { bulkResultEnforcementResultDefinitionsGuard } from '../bulk-result-enforcement-result-definitions.guard';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

describe('bulkResultEnforcementResultDefinitionsGuard', () => {
  let store: InstanceType<typeof BulkResultEnforcementStore>;

  let getBulkResultEnforcemenrtResultDefinitions: jest.Mock;
  let getHearings: jest.Mock;
  let navigateByUrl: jest.Mock;

  const resultDefinition = {
    id: 'id-text',
    label: 'Text',
    shortCode: 'TEXT'
  } as BulkResultEnforcementResultDefinition;

  beforeEach(() => {
    getBulkResultEnforcemenrtResultDefinitions = jest.fn();
    getHearings = jest.fn();
    navigateByUrl = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getBulkResultEnforcemenrtResultDefinitions,
            getHearings,
            getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 }))
          }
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
      () =>
        bulkResultEnforcementResultDefinitionsGuard(
          snapshot,
          undefined as never
        ) as Observable<boolean>
    );

  it('should resolve to true when result definitions already exist in the store for the current hearing date', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 })
    );
    store.search({ filterOptions: { hearingDate: '2028-10-10' } });
    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [resultDefinition] })
    );
    store.loadResultDefinitions('2028-10-10').subscribe();
    getBulkResultEnforcemenrtResultDefinitions.mockClear();

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(getBulkResultEnforcemenrtResultDefinitions).not.toHaveBeenCalled();
    });
  });

  it('should fetch fresh result definitions when the hearing date has changed since they were last loaded', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 })
    );
    store.search({ filterOptions: { hearingDate: '2028-10-10' } });
    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [resultDefinition] })
    );
    store.loadResultDefinitions('2028-10-10').subscribe();

    store.search({ filterOptions: { hearingDate: '2028-11-11' } });
    const otherResultDefinition = {
      id: 'id-wdn',
      label: 'Enforcement warrant withdrawn',
      shortCode: 'WDN'
    } as BulkResultEnforcementResultDefinition;
    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [otherResultDefinition] })
    );

    runGuard(snapshot).subscribe(() => {
      expect(getBulkResultEnforcemenrtResultDefinitions).toHaveBeenCalledWith('2028-11-11');
      expect(store.resultDefinitions()).toEqual([otherResultDefinition]);
    });
  });

  it('should resolve to true after fetching result definitions from the server when not found in the store', () => {
    expect.assertions(2);
    const snapshot = createSnapshot();

    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [resultDefinition] })
    );

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.resultDefinitions()).toEqual([resultDefinition]);
    });
  });

  it('should request result definitions using the hearing date selected on the search form', () => {
    expect.assertions(1);
    const snapshot = createSnapshot();

    getHearings.mockReturnValue(
      of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 })
    );
    store.search({ filterOptions: { hearingDate: '2028-10-10' } });
    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
      of({ resultDefinitions: [resultDefinition] })
    );

    runGuard(snapshot).subscribe(() => {
      expect(getBulkResultEnforcemenrtResultDefinitions).toHaveBeenCalledWith('2028-10-10');
    });
  });

  it('should reject the activation when there is an error fetching the result definitions', () => {
    expect.assertions(2);
    const error = new HttpErrorResponse({ status: 500 });
    const snapshot = createSnapshot('/error-page');

    getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(throwError(() => error));

    runGuard(snapshot).subscribe(didResolve => {
      expect(didResolve).toBe(false);
      expect(navigateByUrl).toHaveBeenCalledWith('/error-page');
    });
  });
});
