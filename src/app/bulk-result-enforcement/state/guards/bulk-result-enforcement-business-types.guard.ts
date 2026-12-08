import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { Observable, of } from 'rxjs';
import { catchError, map, mapTo, switchMap, take, tap } from 'rxjs/operators';
import { BulkResultEnforcementActions } from '../actions';
import { BulkResultEnforcementFeatureState } from '../bulk-result-enforcement.state';
import { getBulkResultEnforcementBusinessTypes } from '../selectors';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

@Injectable()
export class BulkResultEnforcementBusinessTypesGuard implements CanActivate {
  constructor(
    private store: Store<BulkResultEnforcementFeatureState>,
    private bulkResultEnforcementService: BulkResultEnforcementService,
    private router: Router
  ) {}

  hasBusinessTypesInStore(): Observable<boolean> {
    return this.store.pipe(
      select(getBulkResultEnforcementBusinessTypes),
      map(businessTypes => businessTypes.length > 0),
      take(1)
    );
  }

  hasBusinessTypesInApi(): Observable<boolean> {
    return this.bulkResultEnforcementService.getBusinessTypes().pipe(
      tap(businessTypes =>
        this.store.dispatch(
          BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess({
            businessTypes
          })
        )
      ),
      mapTo(true)
    );
  }

  canActivate(route: ActivatedRouteSnapshot): Observable<boolean> {
    const { referenceDataErrorRedirectTo } = route.data as {
      referenceDataErrorRedirectTo?: string;
    };

    return this.hasBusinessTypesInStore().pipe(
      switchMap(hasInStore => (hasInStore ? of(true) : this.hasBusinessTypesInApi())),
      tap({
        error: () => {
          if (referenceDataErrorRedirectTo) {
            this.router.navigateByUrl(referenceDataErrorRedirectTo);
          }
        }
      }),
      catchError(() => of(false))
    );
  }
}
