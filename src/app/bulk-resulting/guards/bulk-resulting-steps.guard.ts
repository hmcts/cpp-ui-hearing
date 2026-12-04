import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Store } from '@ngrx/store';
import { combineLatest, Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { BulkResultingFeatureState } from '../state/bulk-resulting.state';
import {
  getBatchSubmitted,
  getCanContinueWithResults,
  getSelectedHearingIds
} from '../state/selectors';
import { BULK_RESULTING_RESULTS_PATH, BULK_RESULTING_SEARCH_PATH } from '../bulk-resulting.paths';

/**
 * Check your selection and the warning screen need selected cases and saved results. Nothing
 * is kept across a page refresh, so without cases the user goes back to the search screen;
 * with cases but no saved results, back to the results screen.
 */
export const hasBulkResultsGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const router = inject(Router);
  const store = inject<Store<BulkResultingFeatureState>>(Store);
  return combineLatest([
    store.select(getSelectedHearingIds),
    store.select(getCanContinueWithResults)
  ]).pipe(
    take(1),
    map(([selectedHearingIds, canContinue]) => {
      if (selectedHearingIds.length === 0) {
        return router.createUrlTree([BULK_RESULTING_SEARCH_PATH]);
      }
      return canContinue ? true : router.createUrlTree([BULK_RESULTING_RESULTS_PATH]);
    })
  );
};

// Results submitted shows the service's answer, so without one the user goes back to search
export const hasBatchSubmittedGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const router = inject(Router);
  return inject<Store<BulkResultingFeatureState>>(Store)
    .select(getBatchSubmitted)
    .pipe(
      take(1),
      map(batchSubmitted =>
        batchSubmitted ? true : router.createUrlTree([BULK_RESULTING_SEARCH_PATH])
      )
    );
};
