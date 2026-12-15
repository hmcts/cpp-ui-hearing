import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { BulkResultEnforcementStore } from './bulk-result-enforcement.store';

export const bulkResultEnforcementResultDefinitionsGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot
): Observable<boolean> => {
  const { referenceDataErrorRedirectTo } = route.data as { referenceDataErrorRedirectTo?: string };
  const store = inject(BulkResultEnforcementStore);
  const router = inject(Router);

  if (store.hasResultDefinitions(store.filterOptions().hearingDate)) {
    return of(true);
  }

  return store.loadResultDefinitions(store.filterOptions().hearingDate).pipe(
    map(() => true),
    tap({
      error: () => {
        if (referenceDataErrorRedirectTo) {
          router.navigateByUrl(referenceDataErrorRedirectTo);
        }
      }
    }),
    catchError(() => of(false))
  );
};
