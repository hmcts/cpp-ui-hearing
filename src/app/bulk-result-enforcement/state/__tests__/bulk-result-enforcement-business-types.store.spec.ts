import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { of, throwError } from 'rxjs';
import { RotaBusinessType, RotaBusinessTypeCode } from '@cpp/reference-data';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { withBulkResultEnforcementBusinessTypes } from '../bulk-result-enforcement-business-types.store';

function buildBusinessType(
  typeCode: string,
  typeDescription: string,
  seqNum: number
): RotaBusinessType {
  return {
    id: typeCode,
    typeCode: typeCode as RotaBusinessTypeCode,
    typeDescription,
    seqNum,
    slot: false,
    duration: false
  };
}

describe('withBulkResultEnforcementBusinessTypes', () => {
  const StoreClass = signalStore(withBulkResultEnforcementBusinessTypes());
  type BusinessTypesTestStore = InstanceType<typeof StoreClass>;
  let store: BusinessTypesTestStore;
  let bulkResultEnforcementService: jest.Mocked<
    Pick<BulkResultEnforcementService, 'getBusinessTypes'>
  >;

  beforeEach(() => {
    bulkResultEnforcementService = { getBusinessTypes: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        StoreClass
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should create the store with no business types', () => {
    expect(store.businessTypes()).toEqual([]);
    expect(store.hasBusinessTypes()).toBe(false);
  });

  describe('loadBusinessTypes', () => {
    it('should store the business types returned by the service', done => {
      const businessTypes = [buildBusinessType('TRI', 'Trial', 1)];
      bulkResultEnforcementService.getBusinessTypes.mockReturnValue(of(businessTypes));

      store.loadBusinessTypes().subscribe(() => {
        expect(store.businessTypes()).toEqual(businessTypes);
        expect(store.hasBusinessTypes()).toBe(true);
        done();
      });
    });

    it('should resolve with no business types when the service fails, rather than erroring', done => {
      bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
        throwError(() => new Error('not found'))
      );

      store.loadBusinessTypes().subscribe(businessTypes => {
        expect(businessTypes).toEqual([]);
        expect(store.businessTypes()).toEqual([]);
        expect(store.hasBusinessTypes()).toBe(false);
        done();
      });
    });
  });

  describe('businessTypeOptions', () => {
    it('should map businessTypes to select options ordered by seqNum', done => {
      bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
        of([buildBusinessType('TRI', 'Trial', 2), buildBusinessType('ADM', 'Adjournment', 1)])
      );

      store.loadBusinessTypes().subscribe(() => {
        expect(store.businessTypeOptions()).toEqual([
          { value: 'ADM', label: 'Adjournment' },
          { value: 'TRI', label: 'Trial' }
        ]);
        done();
      });
    });
  });

  describe('businessTypeDescriptionsByCode', () => {
    it('should map businessTypes to a code/description lookup', done => {
      bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
        of([buildBusinessType('ENF', 'Enforcement', 1)])
      );

      store.loadBusinessTypes().subscribe(() => {
        expect(store.businessTypeDescriptionsByCode()).toEqual({ ENF: 'Enforcement' });
        done();
      });
    });
  });
});
