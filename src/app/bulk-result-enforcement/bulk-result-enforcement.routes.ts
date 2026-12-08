import { Routes } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { OrganisationUnitsGuard } from '@cpp/reference-data';
import {
  BULK_RESULT_ENFORCEMENT_FEATURE_KEY,
  bulkResultEnforcementFeatureReducer,
  BulkResultEnforcementEffects,
  BulkResultEnforcementBusinessTypesGuard
} from './state';
import { ERROR_ROUTE_PATHS } from '@cpp/application';
import { permissionsExist, RolePermission, UserPermissionsExistGuard } from '@cpp/users-groups';
import { userPermissions } from '../config';

export const manageBulkResultEnforcementGuardHelper = (permissions: RolePermission[]) =>
  permissionsExist(permissions, [userPermissions.viewBulkResultEnforcement]);

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./containers/bulk-result-enforcement.container').then(
        c => c.BulkResultEnforcementContainer
      ),
    canActivate: [
      UserPermissionsExistGuard,
      OrganisationUnitsGuard,
      BulkResultEnforcementBusinessTypesGuard
    ],
    providers: [
      provideState(BULK_RESULT_ENFORCEMENT_FEATURE_KEY, bulkResultEnforcementFeatureReducer),
      provideEffects(BulkResultEnforcementEffects),
      BulkResultEnforcementBusinessTypesGuard
    ],
    data: {
      title: 'Bulk Result Enforcement | Common Platform | GOV.UK',
      userPermissionsExistsPredicate: manageBulkResultEnforcementGuardHelper,
      userPermissionsExistsErrorRedirectTo: `/${ERROR_ROUTE_PATHS.unauthorised}`
    }
  },
  {
    path: 'result-selected-hearings',
    loadComponent: () =>
      import('./containers/result-selected-hearings.container').then(
        c => c.ResultSelectedHearingsContainer
      ),
    providers: [
      provideState(BULK_RESULT_ENFORCEMENT_FEATURE_KEY, bulkResultEnforcementFeatureReducer),
      provideEffects(BulkResultEnforcementEffects)
    ],
    data: {
      title: 'Result Selected Hearings | Common Platform | GOV.UK'
    }
  }
];
