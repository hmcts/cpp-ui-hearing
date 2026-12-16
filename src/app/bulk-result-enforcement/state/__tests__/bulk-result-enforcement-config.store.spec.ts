import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { of } from 'rxjs';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { withBulkResultingConfig } from '../bulk-result-enforcement-config.store';

describe('withBulkResultingConfig', () => {
  const StoreClass = signalStore(withBulkResultingConfig());
  type ConfigTestStore = InstanceType<typeof StoreClass>;
  let store: ConfigTestStore;
  let bulkResultEnforcementService: jest.Mocked<Pick<BulkResultEnforcementService, 'getConfig'>>;

  beforeEach(() => {
    bulkResultEnforcementService = { getConfig: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        StoreClass
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should create the store with no config loaded', () => {
    expect(store.maxBatchSize()).toBe(0);
    expect(store.hasConfig()).toBe(false);
  });

  describe('loadConfig', () => {
    it('should store the maxBatchSize returned by the service', done => {
      bulkResultEnforcementService.getConfig.mockReturnValue(of({ maxBatchSize: 100 }));

      store.loadConfig().subscribe(() => {
        expect(store.maxBatchSize()).toBe(100);
        expect(store.hasConfig()).toBe(true);
        done();
      });
    });
  });
});
