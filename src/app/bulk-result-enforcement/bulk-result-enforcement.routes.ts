import { Routes } from '@angular/router';
import {
  HearingTypesGuard,
  OrganisationUnitsGuard,
  RotaBusinessTypesGuard
} from '@cpp/reference-data';
import {
  BulkResultEnforcementStore,
  bulkResultEnforcementBusinessTypesGuard,
  bulkResultEnforcementResultDefinitionsGuard,
  bulkResultingConfigGuard,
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
      bulkResultEnforcementBusinessTypesGuard,
      bulkResultingConfigGuard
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
        canActivate: [resultSelectedHearingsGuard, bulkResultEnforcementResultDefinitionsGuard],
        data: {
          title: 'Result Selected Hearings | Common Platform | GOV.UK'
        }
      },
      {
        path: 'court-selection',
        loadComponent: () =>
          import('./containers/court-selection.container').then(c => c.CourtSelectionContainer),
        canActivate: [resultSelectedHearingsGuard],
        data: {
          title: 'Select Court | Common Platform | GOV.UK'
        }
      },
      {
        path: 'allocate-hearing',
        loadComponent: () =>
          import('./containers/allocate-hearing.container').then(c => c.AllocateHearingContainer),
        canActivate: [resultSelectedHearingsGuard, RotaBusinessTypesGuard, HearingTypesGuard],
        data: {
          title: 'Search For Available Sessions | Common Platform | GOV.UK'
        }
      },
      {
        path: 'check-result-selection',
        loadComponent: () =>
          import('./containers/check-bulk-result-selection.container').then(
            c => c.CheckBulkResultSelectionContainer
          ),
        canActivate: [resultSelectedHearingsGuard],
        data: {
          title: 'Check Your Selection | Common Platform | GOV.UK'
        }
      },
      {
        path: 'apply-share-results-confirmation',
        loadComponent: () =>
          import('./containers/apply-share-results-confirmation.container').then(
            c => c.ApplyShareResultsConfirmationContainer
          ),
        canActivate: [resultSelectedHearingsGuard],
        data: {
          title: 'Apply and Share Results | Common Platform | GOV.UK'
        }
      },
      {
        path: 'results-submitted',
        loadComponent: () =>
          import('./containers/results-submitted.container').then(c => c.ResultsSubmittedContainer),
        canActivate: [resultSelectedHearingsGuard],
        data: {
          title: 'Results Submitted | Common Platform | GOV.UK'
        }
      }
    ]
  }
];
