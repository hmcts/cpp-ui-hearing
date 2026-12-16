import { inject } from '@angular/core';
import { CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { BulkResultEnforcementStore } from './bulk-result-enforcement.store';

export const resultSelectedHearingsGuard: CanActivateFn = (
  _route,
  state: RouterStateSnapshot
): boolean | UrlTree => {
  const store = inject(BulkResultEnforcementStore);
  const router = inject(Router);

  if (store.selectedHearingIds().length > 0) {
    return true;
  }

  const [path] = state.url.split(/[?#]/);
  const segments = path.split('/').filter(Boolean);
  segments.pop();

  return router.parseUrl(`/${segments.join('/')}`);
};
