import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { BulkResultEnforcementStore } from './bulk-result-enforcement.store';

export const bulkResultEnforcementBusinessTypesGuard: CanActivateFn = (): Observable<boolean> => {
  const store = inject(BulkResultEnforcementStore);

  if (store.hasBusinessTypes()) {
    return of(true);
  }

  return store.loadBusinessTypes().pipe(map(() => true));
};
