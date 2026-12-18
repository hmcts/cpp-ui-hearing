import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { RotaBusinessType } from '@cpp/reference-data';
import { SchedulingService } from '@cpp/scheduling';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { bulkResultEnforcementBusinessTypesGuard } from '../bulk-result-enforcement-business-types.guard';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

describe('bulkResultEnforcementBusinessTypesGuard', () => {
  let store: InstanceType<typeof BulkResultEnforcementStore>;

  let getBusinessTypes: jest.Mock;

  const businessType = { typeCode: 'TRI', typeDescription: 'Trial' } as RotaBusinessType;

  beforeEach(() => {
    getBusinessTypes = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getBusinessTypes,
            getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 }))
          }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(BulkResultEnforcementStore);
  });

  const runGuard = (): Observable<boolean> =>
    TestBed.runInInjectionContext(
      () =>
        bulkResultEnforcementBusinessTypesGuard(
          undefined as never,
          undefined as never
        ) as Observable<boolean>
    );

  it('should resolve to true when business types already exist in the store', () => {
    expect.assertions(2);

    getBusinessTypes.mockReturnValue(of([businessType]));
    store.loadBusinessTypes().subscribe();
    getBusinessTypes.mockClear();

    runGuard().subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(getBusinessTypes).not.toHaveBeenCalled();
    });
  });

  it('should resolve to true after fetching business types from the server when not found in the store', () => {
    expect.assertions(2);

    getBusinessTypes.mockReturnValue(of([businessType]));

    runGuard().subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.businessTypes()).toEqual([businessType]);
    });
  });

  it('should still resolve to true, with no business types, when the server fails to fetch them', () => {
    expect.assertions(2);

    getBusinessTypes.mockReturnValue(throwError(() => new Error('not found')));

    runGuard().subscribe(didResolve => {
      expect(didResolve).toBe(true);
      expect(store.businessTypes()).toEqual([]);
    });
  });
});
