import { Routes } from '@angular/router';
import { OrganisationUnitsGuard } from '@cpp/reference-data';
import {
  BulkResultEnforcementStore,
  bulkResultEnforcementBusinessTypesGuard,
  resultSelectedHearingsGuard
} from './state';
import { ERROR_ROUTE_PATHS } from '@cpp/application';
import { permissionsExist, RolePermission, UserPermissionsExistGuard } from '@cpp/users-groups';
import { userPermissions } from '../config';

export const manageBulkResultEnforcementGuardHelper = (permissions: RolePermission[]) =>
  permissionsExist(permissions, [userPermissions.viewBulkResultEnforcement]);

export const routes: Routes = [
  {
    path: '',
    providers: [BulkResultEnforcementStore],
    canActivate: [
      UserPermissionsExistGuard,
      OrganisationUnitsGuard,
      bulkResultEnforcementBusinessTypesGuard
    ],
    data: {
      userPermissionsExistsPredicate: manageBulkResultEnforcementGuardHelper,
      userPermissionsExistsErrorRedirectTo: `/${ERROR_ROUTE_PATHS.unauthorised}`
    },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./containers/bulk-result-enforcement.container').then(
            c => c.BulkResultEnforcementContainer
          ),
        data: {
          title: 'Bulk Result Enforcement | Common Platform | GOV.UK'
        }
      },
      {
        path: 'result-selected-hearings',
        loadComponent: () =>
          import('./containers/result-selected-hearings.container').then(
            c => c.ResultSelectedHearingsContainer
          ),
        canActivate: [resultSelectedHearingsGuard],
        data: {
          title: 'Result Selected Hearings | Common Platform | GOV.UK'
        }
      }
    ]
  }
];
