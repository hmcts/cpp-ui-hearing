import { AppState } from '../../core/reducers';
import { BulkResultEnforcementState } from '../model';

export const BULK_RESULT_ENFORCEMENT_FEATURE_KEY = 'bulkResultEnforcement';

export interface BulkResultEnforcementFeatureState extends AppState {
  bulkResultEnforcement: BulkResultEnforcementState;
}

export const initialState: BulkResultEnforcementState = {
  filterOptions: {
    courtSession: 'ANY',
    pageNumber: 1,
    pageSize: 100
  },
  hearings: [],
  hearingsById: {},
  totalPages: 0,
  totalMatched: 0,
  selectedHearingIds: [],
  hasSearched: false,
  businessTypes: []
};
