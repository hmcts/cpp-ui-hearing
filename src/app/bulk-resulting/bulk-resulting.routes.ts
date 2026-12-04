import { Routes } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { OrganisationUnitsGuard, RotaBusinessTypesGuard } from '@cpp/reference-data';
import {
  BULK_RESULTING_FEATURE_KEY,
  bulkResultingFeatureReducer,
  BulkResultingEffects
} from './state';
import { hasSelectedHearingsGuard } from './guards/has-selected-hearings.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [OrganisationUnitsGuard, RotaBusinessTypesGuard],
    providers: [
      provideState(BULK_RESULTING_FEATURE_KEY, bulkResultingFeatureReducer),
      provideEffects(BulkResultingEffects)
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./containers/bulk-resulting.container').then(c => c.BulkResultingContainer),
        data: {
          title: 'Bulk Resulting | Common Platform | GOV.UK'
        }
      },
      {
        path: 'action',
        loadComponent: () =>
          import('./containers/bulk-resulting-action.container').then(
            c => c.BulkResultingActionContainer
          ),
        data: {
          title: 'Bulk Resulting Action | Common Platform | GOV.UK'
        }
      },
      {
        path: 'result-selected-hearings',
        canActivate: [hasSelectedHearingsGuard],
        loadComponent: () =>
          import('./containers/result-selected-hearings.container').then(
            c => c.ResultSelectedHearingsContainer
          ),
        data: {
          title: 'Result Selected Hearings | Common Platform | GOV.UK'
        }
      }
    ]
  }
];
