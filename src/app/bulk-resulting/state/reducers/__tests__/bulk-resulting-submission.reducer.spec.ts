import { OrganisationUnit } from '@cpp/reference-data';
import { bulkResultingReducer } from '../bulk-resulting.reducer';
import { BulkResultingActions } from '../../actions';
import { initialState } from '../../bulk-resulting.state';
import { AttendanceTypeEnum } from '../../../../core/model/defendants-attendance';
import {
  BatchSubmission,
  BatchSubmitted,
  BulkParsedResult,
  BulkResultDefinition,
  BulkResultEntry,
  BulkResultingHearing,
  BulkResultingState
} from '../../../model';

const savedResult: BulkResultEntry = {
  id: 'result-1',
  shortCode: 'WDN',
  label: 'Withdrawn',
  status: 'saved',
  parsedResult: { resultDefinitionId: 'def-1', promptChoices: [] } as unknown as BulkParsedResult,
  resultPrompts: [],
  errorMessage: null
};

const submission = { bulkId: 'bulk-1' } as BatchSubmission;

// a state on the warning screen with a bulkId made
const preparedState = (overrides: Partial<BulkResultingState> = {}): BulkResultingState => ({
  ...initialState,
  filterOptions: {
    ...initialState.filterOptions,
    courtCentre: { id: 'court-1' } as OrganisationUnit,
    hearingDate: '2024-08-13'
  },
  hearings: [{ id: 'h1' } as BulkResultingHearing, { id: 'h2' } as BulkResultingHearing],
  hearingsById: {
    h1: { id: 'h1' } as BulkResultingHearing,
    h2: { id: 'h2' } as BulkResultingHearing
  },
  selectedHearingIds: ['h1', 'h2'],
  results: [savedResult],
  bulkId: 'bulk-1',
  ...overrides
});

describe('bulkResultingReducer: attendance and submission', () => {
  it('should record Not present by default and nothing submitted', () => {
    expect(initialState.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
    expect(initialState.bulkId).toBeNull();
    expect(initialState.submitStatus).toBe('idle');
    expect(initialState.submitError).toBeNull();
    expect(initialState.batchSubmitted).toBeNull();
    expect(initialState.submittedResults).toEqual([]);
  });

  it('should set the attendance type', () => {
    const state = bulkResultingReducer(
      initialState,
      BulkResultingActions.setBulkAttendanceType({ attendanceType: AttendanceTypeEnum.BY_VIDEO })
    );
    expect(state.attendanceType).toBe(AttendanceTypeEnum.BY_VIDEO);
  });

  describe('prepareBulkSubmission', () => {
    it('should make the bulkId when there is none', () => {
      const state = bulkResultingReducer(
        preparedState({ bulkId: null }),
        BulkResultingActions.prepareBulkSubmission({ bulkId: 'bulk-new' })
      );
      expect(state.bulkId).toBe('bulk-new');
    });

    it('should keep the bulkId already made, so a resend is a replay', () => {
      const state = bulkResultingReducer(
        preparedState(),
        BulkResultingActions.prepareBulkSubmission({ bulkId: 'bulk-new' })
      );
      expect(state.bulkId).toBe('bulk-1');
    });

    it('should clear an earlier refusal', () => {
      const state = bulkResultingReducer(
        preparedState({ submitStatus: 'failed', submitError: { status: 503 } }),
        BulkResultingActions.prepareBulkSubmission({ bulkId: 'bulk-new' })
      );
      expect(state.submitStatus).toBe('idle');
      expect(state.submitError).toBeNull();
      expect(state.bulkId).toBe('bulk-1');
    });

    it('should change nothing while a submission is unanswered', () => {
      const before = preparedState({ submitStatus: 'submitting' });
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.prepareBulkSubmission({ bulkId: 'bulk-new' })
      );
      expect(state).toBe(before);
    });
  });

  describe('submitting', () => {
    it('should mark the submission as in flight', () => {
      const state = bulkResultingReducer(
        preparedState({ submitStatus: 'failed', submitError: { status: 503 } }),
        BulkResultingActions.submitBulkBatch({ submission })
      );
      expect(state.submitStatus).toBe('submitting');
      expect(state.submitError).toBeNull();
      expect(state.bulkId).toBe('bulk-1');
    });

    it('should store the accepted batch and clear the journey so it cannot be sent again', () => {
      const batchSubmitted: BatchSubmitted = {
        bulkId: 'bulk-1',
        takenCount: 2,
        notTakenHearingIds: []
      };
      const before = preparedState({
        submitStatus: 'submitting',
        attendanceType: AttendanceTypeEnum.BY_VIDEO
      });
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      expect(state.submitStatus).toBe('submitted');
      expect(state.submitError).toBeNull();
      expect(state.batchSubmitted).toEqual(batchSubmitted);
      expect(state.submittedResults).toEqual([{ shortCode: 'WDN', label: 'Withdrawn' }]);
      expect(state.selectedHearingIds).toEqual([]);
      expect(state.results).toEqual([]);
      expect(state.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
      expect(state.bulkId).toBeNull();
      // the last search is kept so it can be run again
      expect(state.filterOptions).toBe(before.filterOptions);
      expect(state.hearings).toBe(before.hearings);
    });

    it('should keep the accepted batch when the search is refreshed afterwards', () => {
      const batchSubmitted: BatchSubmitted = {
        bulkId: 'bulk-1',
        takenCount: 2,
        notTakenHearingIds: []
      };
      const submitted = bulkResultingReducer(
        preparedState({ submitStatus: 'submitting' }),
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      const state = bulkResultingReducer(
        submitted,
        BulkResultingActions.searchBulkResultingSuccess({
          result: {
            hearings: [],
            totalPages: 0,
            totalMatched: 0,
            displayedCount: 0,
            inFlightCount: 2
          },
          filterOptions: submitted.filterOptions,
          resetSelection: false
        })
      );
      expect(state.selectedHearingIds).toEqual([]);
      expect(state.batchSubmitted).toEqual(batchSubmitted);
    });

    it.each([
      [{ status: 503, code: 'DEPENDENCY_UNAVAILABLE' }],
      [{ status: 0 }],
      [{ status: 400, code: 'TEMPLATE_INVALID' }],
      [{ status: 422, code: 'TOO_MANY_RESULTS' }]
    ])('should keep the bulkId after the refusal %o', error => {
      const state = bulkResultingReducer(
        preparedState({ submitStatus: 'submitting' }),
        BulkResultingActions.submitBulkBatchFailure({ error })
      );
      expect(state.submitStatus).toBe('failed');
      expect(state.submitError).toEqual(error);
      expect(state.bulkId).toBe('bulk-1');
    });

    // the service answers any replay of these with the same 409, so a retry needs a new bulkId
    it.each([
      [{ status: 409, code: 'BULK_ID_REUSED' }],
      [{ status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1'] }]
    ])('should drop the bulkId after the refusal %o', error => {
      const state = bulkResultingReducer(
        preparedState({ submitStatus: 'submitting' }),
        BulkResultingActions.submitBulkBatchFailure({ error })
      );
      expect(state.bulkId).toBeNull();
      expect(state.submitError).toEqual(error);
    });
  });

  describe('a change to what would be submitted', () => {
    const failedState = () =>
      preparedState({ submitStatus: 'failed', submitError: { status: 503 } });

    it('should drop the bulkId and the refusal when a case is removed', () => {
      const state = bulkResultingReducer(
        failedState(),
        BulkResultingActions.setHearingsSelection({ hearingIds: ['h2'], selected: false })
      );
      expect(state.selectedHearingIds).toEqual(['h1']);
      expect(state.bulkId).toBeNull();
      expect(state.submitError).toBeNull();
      expect(state.submitStatus).toBe('idle');
    });

    it('should drop the bulkId when a result is deleted', () => {
      const state = bulkResultingReducer(
        failedState(),
        BulkResultingActions.deleteBulkResult({ resultId: 'result-1' })
      );
      expect(state.bulkId).toBeNull();
    });

    it('should drop the bulkId when a result is added', () => {
      const state = bulkResultingReducer(
        failedState(),
        BulkResultingActions.addBulkResult({
          resultId: 'result-2',
          resultDefinition: {
            id: 'def-2',
            shortCode: 'TEXT',
            label: 'Text'
          } as BulkResultDefinition,
          orderedDate: '2024-08-13'
        })
      );
      expect(state.bulkId).toBeNull();
    });

    it('should drop the bulkId when result details are changed', () => {
      const state = bulkResultingReducer(
        failedState(),
        BulkResultingActions.saveBulkResultPrompts({ resultId: 'result-1', resultPrompts: [] })
      );
      expect(state.bulkId).toBeNull();
    });

    it('should drop the bulkId when the attendance is changed', () => {
      const state = bulkResultingReducer(
        failedState(),
        BulkResultingActions.setBulkAttendanceType({ attendanceType: AttendanceTypeEnum.IN_PERSON })
      );
      expect(state.bulkId).toBeNull();
    });

    it('should keep the bulkId when the attendance is set to the value it has', () => {
      const state = bulkResultingReducer(
        preparedState(),
        BulkResultingActions.setBulkAttendanceType({
          attendanceType: AttendanceTypeEnum.NOT_PRESENT
        })
      );
      expect(state.bulkId).toBe('bulk-1');
    });

    it('should keep the bulkId when the search is refreshed without changing the selection', () => {
      const before = preparedState();
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.searchBulkResultingSuccess({
          result: {
            hearings: before.hearings,
            totalPages: 1,
            totalMatched: 2,
            displayedCount: 2,
            inFlightCount: 0
          },
          filterOptions: { ...before.filterOptions },
          resetSelection: false
        })
      );
      expect(state.bulkId).toBe('bulk-1');
    });

    it('should start again with Not present and no bulkId on a new search', () => {
      const before = preparedState({ attendanceType: AttendanceTypeEnum.BY_VIDEO });
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.searchBulkResultingSuccess({
          result: {
            hearings: before.hearings,
            totalPages: 1,
            totalMatched: 2,
            displayedCount: 2,
            inFlightCount: 0
          },
          filterOptions: before.filterOptions
        })
      );
      expect(state.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
      expect(state.bulkId).toBeNull();
    });

    it('should leave an unanswered submission in flight', () => {
      const state = bulkResultingReducer(
        preparedState({ submitStatus: 'submitting' }),
        BulkResultingActions.setBulkAttendanceType({ attendanceType: AttendanceTypeEnum.IN_PERSON })
      );
      expect(state.submitStatus).toBe('submitting');
      expect(state.bulkId).toBeNull();
    });

    it('should forget everything on reset', () => {
      const state = bulkResultingReducer(
        preparedState({
          attendanceType: AttendanceTypeEnum.BY_VIDEO,
          batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: [] },
          submitStatus: 'submitted'
        }),
        BulkResultingActions.resetBulkResulting()
      );
      expect(state.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
      expect(state.bulkId).toBeNull();
      expect(state.submitStatus).toBe('idle');
      expect(state.batchSubmitted).toBeNull();
    });
  });
});
