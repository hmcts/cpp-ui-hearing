import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';
import { provideMockStore } from '@ngrx/store/testing';
import { Observable } from 'rxjs';
import { hasSelectedHearingsGuard } from '../has-selected-hearings.guard';
import { BulkResultingFeatureState } from '../../state/bulk-resulting.state';

describe('hasSelectedHearingsGuard', () => {
  const run = (selectedHearingIds: string[]): Observable<boolean | UrlTree> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockStore({
          initialState: {
            bulkResulting: { selectedHearingIds }
          } as unknown as BulkResultingFeatureState
        })
      ]
    });
    return TestBed.runInInjectionContext(
      () =>
        hasSelectedHearingsGuard(
          {} as ActivatedRouteSnapshot,
          {} as RouterStateSnapshot
        ) as Observable<boolean | UrlTree>
    );
  };

  it('should allow the step when hearings are selected', done => {
    run(['1']).subscribe(result => {
      expect(result).toBe(true);
      done();
    });
  });

  it('should send the user back to the search screen when nothing is selected', done => {
    run([]).subscribe(result => {
      const router = TestBed.inject(Router);
      expect(router.serializeUrl(result as UrlTree)).toBe('/bulk-resulting');
      done();
    });
  });
});
