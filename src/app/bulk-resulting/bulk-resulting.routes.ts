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
import { hasBatchSubmittedGuard, hasBulkResultsGuard } from './guards/bulk-resulting-steps.guard';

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
        path: 'result-selected-hearings',
        canActivate: [hasSelectedHearingsGuard],
        loadComponent: () =>
          import('./containers/result-selected-hearings.container').then(
            c => c.ResultSelectedHearingsContainer
          ),
        data: {
          title: 'Result Selected Hearings | Common Platform | GOV.UK'
        }
      },
      {
        path: 'check',
        canActivate: [hasBulkResultsGuard],
        loadComponent: () =>
          import('./containers/check-your-selection.container').then(
            c => c.CheckYourSelectionContainer
          ),
        data: {
          title: 'Check your selection | Common Platform | GOV.UK'
        }
      },
      {
        path: 'warning',
        canActivate: [hasBulkResultsGuard],
        loadComponent: () =>
          import('./containers/share-results-warning.container').then(
            c => c.ShareResultsWarningContainer
          ),
        data: {
          title: 'Share results | Common Platform | GOV.UK'
        }
      },
      {
        path: 'submitted',
        canActivate: [hasBatchSubmittedGuard],
        loadComponent: () =>
          import('./containers/results-submitted.container').then(c => c.ResultsSubmittedContainer),
        data: {
          title: 'Results submitted | Common Platform | GOV.UK'
        }
      }
    ]
  }
];
