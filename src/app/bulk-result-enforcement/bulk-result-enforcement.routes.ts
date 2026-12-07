import { Routes } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { OrganisationUnitsGuard, RotaBusinessTypesGuard } from '@cpp/reference-data';
import {
  BULK_RESULT_ENFORCEMENT_FEATURE_KEY,
  bulkResultEnforcementFeatureReducer,
  BulkResultEnforcementEffects
} from './state';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./containers/bulk-result-enforcement.container').then(
        c => c.BulkResultEnforcementContainer
      ),
    canActivate: [OrganisationUnitsGuard, RotaBusinessTypesGuard],
    providers: [
      provideState(BULK_RESULT_ENFORCEMENT_FEATURE_KEY, bulkResultEnforcementFeatureReducer),
      provideEffects(BulkResultEnforcementEffects)
    ],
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
    providers: [
      provideState(BULK_RESULT_ENFORCEMENT_FEATURE_KEY, bulkResultEnforcementFeatureReducer),
      provideEffects(BulkResultEnforcementEffects)
    ],
    data: {
      title: 'Result Selected Hearings | Common Platform | GOV.UK'
    }
  }
];
