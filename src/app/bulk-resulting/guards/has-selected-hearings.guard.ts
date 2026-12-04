import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { BulkResultingFeatureState } from '../state/bulk-resulting.state';
import { getSelectedHearingIds } from '../state/selectors';
import { BULK_RESULTING_SEARCH_PATH } from '../bulk-resulting.paths';

/**
 * Nothing is kept across a page refresh, so a later step opened without any selected
 * hearings goes back to the search screen.
 */
export const hasSelectedHearingsGuard: CanActivateFn = (): Observable<boolean | UrlTree> => {
  const router = inject(Router);
  return inject<Store<BulkResultingFeatureState>>(Store)
    .select(getSelectedHearingIds)
    .pipe(
      take(1),
      map(selectedHearingIds =>
        selectedHearingIds.length > 0 ? true : router.createUrlTree([BULK_RESULTING_SEARCH_PATH])
      )
    );
};
