import { AppState } from '../../core/reducers';
import { BulkResultingState, DEFAULT_BULK_ATTENDANCE_TYPE, DEFAULT_MAX_BATCH_SIZE } from '../model';

export const BULK_RESULTING_FEATURE_KEY = 'bulkResulting';

export interface BulkResultingFeatureState extends AppState {
  bulkResulting: BulkResultingState;
}

export const initialState: BulkResultingState = {
  filterOptions: {
    courtSession: 'ANY',
    pageNumber: 1,
    pageSize: 100
  },
  hearings: [],
  hearingsById: {},
  totalPages: 0,
  totalMatched: 0,
  displayedCount: 0,
  inFlightCount: 0,
  selectedHearingIds: [],
  maxBatchSize: DEFAULT_MAX_BATCH_SIZE,
  resultDefinitions: [],
  resultDefinitionsStatus: 'idle',
  resultDefinitionsDate: null,
  results: [],
  hasSearched: false,
  replacingSearch: false,
  searchError: null,
  pendingSearch: null,
  attendanceType: DEFAULT_BULK_ATTENDANCE_TYPE,
  bulkId: null,
  submitStatus: 'idle',
  submitError: null,
  batchSubmitted: null,
  submittedResults: [],
  pendingBatch: null
};
