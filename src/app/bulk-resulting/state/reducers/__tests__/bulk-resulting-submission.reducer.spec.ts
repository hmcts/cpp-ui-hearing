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

const submission = { bulkId: 'bulk-1', hearingIds: ['h1', 'h2'] } as BatchSubmission;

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

// the same state once the batch has been sent and is unanswered
const sentState = (overrides: Partial<BulkResultingState> = {}): BulkResultingState =>
  bulkResultingReducer(
    preparedState(overrides),
    BulkResultingActions.submitBulkBatch({ submission })
  );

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
      const before = sentState({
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
      // the last search is kept so it can be run again, from the first page, as the submitted
      // cases have left it and a later page may now be empty
      expect(state.filterOptions).toEqual({ ...before.filterOptions, pageNumber: 1 });
    });

    it('should take the submitted cases out of the kept search and count them in flight', () => {
      const batchSubmitted: BatchSubmitted = {
        bulkId: 'bulk-1',
        takenCount: 1,
        notTakenHearingIds: ['h2']
      };
      const h3 = { id: 'h3' } as BulkResultingHearing;
      const before = sentState({
        hearings: [{ id: 'h1' } as BulkResultingHearing, h3],
        hearingsById: {
          h1: { id: 'h1' } as BulkResultingHearing,
          h2: { id: 'h2' } as BulkResultingHearing,
          h3
        },
        displayedCount: 2,
        totalMatched: 3,
        inFlightCount: 4
      });
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      // h2 was selected on another page; h1 and h2 are both in flight now, so neither is offered
      expect(state.hearings).toEqual([h3]);
      expect(state.hearingsById).toEqual({ h3 });
      expect(state.displayedCount).toBe(1);
      expect(state.totalMatched).toBe(1);
      expect(state.inFlightCount).toBe(5);
    });

    it('should not count below zero when the kept counts are already lower', () => {
      const state = bulkResultingReducer(
        sentState({ displayedCount: 1, totalMatched: 1 }),
        BulkResultingActions.submitBulkBatchSuccess({
          batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: [] }
        })
      );
      expect(state.hearings).toEqual([]);
      expect(state.displayedCount).toBe(0);
      expect(state.totalMatched).toBe(0);
      expect(state.inFlightCount).toBe(2);
    });

    it('should keep the accepted batch when the search is refreshed afterwards', () => {
      const batchSubmitted: BatchSubmitted = {
        bulkId: 'bulk-1',
        takenCount: 2,
        notTakenHearingIds: []
      };
      const submitted = bulkResultingReducer(
        sentState(),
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
        sentState(),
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
        sentState(),
        BulkResultingActions.submitBulkBatchFailure({ error })
      );
      expect(state.bulkId).toBeNull();
      expect(state.submitError).toEqual(error);
    });
  });

  describe('while the batch is unanswered', () => {
    const batchSubmitted: BatchSubmitted = {
      bulkId: 'bulk-1',
      takenCount: 2,
      notTakenHearingIds: []
    };

    it('should keep what was sent and the results it was built from', () => {
      const state = sentState();
      expect(state.submitStatus).toBe('submitting');
      expect(state.pendingBatch).toEqual({
        submission,
        results: [{ shortCode: 'WDN', label: 'Withdrawn' }]
      });
    });

    it('should not send a second batch until the first is answered', () => {
      const before = sentState();
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.submitBulkBatch({
          submission: { ...submission, bulkId: 'bulk-2' }
        })
      );
      expect(state).toBe(before);
    });

    it.each([
      [
        'the attendance',
        BulkResultingActions.setBulkAttendanceType({ attendanceType: AttendanceTypeEnum.IN_PERSON })
      ],
      [
        'the cases',
        BulkResultingActions.setHearingsSelection({ hearingIds: ['h2'], selected: false })
      ],
      ['a result deleted', BulkResultingActions.deleteBulkResult({ resultId: 'result-1' })],
      ['a result reopened', BulkResultingActions.editBulkResult({ resultId: 'result-1' })],
      [
        'result details',
        BulkResultingActions.saveBulkResultPrompts({ resultId: 'result-1', resultPrompts: [] })
      ],
      [
        'a result added',
        BulkResultingActions.addBulkResult({
          resultId: 'result-2',
          resultDefinition: {
            id: 'def-2',
            shortCode: 'TEXT',
            label: 'Text'
          } as BulkResultDefinition,
          orderedDate: '2024-08-13'
        })
      ],
      ['a lower cap', BulkResultingActions.loadBulkResultingConfigSuccess({ maxBatchSize: 1 })]
    ])('should not let %s change while it is sent', (_change, action) => {
      const before = sentState({
        results: [
          {
            ...savedResult,
            parsedResult: {
              resultDefinitionId: 'def-1',
              promptChoices: [{}]
            } as unknown as BulkParsedResult
          }
        ]
      });
      const state = bulkResultingReducer(before, action);
      expect(state.selectedHearingIds).toBe(before.selectedHearingIds);
      expect(state.results).toBe(before.results);
      expect(state.attendanceType).toBe(before.attendanceType);
      expect(state.bulkId).toBe('bulk-1');
      expect(state.submitStatus).toBe('submitting');
    });

    it('should apply a 202 to the cases and results that were sent', () => {
      const state = bulkResultingReducer(
        sentState({ inFlightCount: 1 }),
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      expect(state.submittedResults).toEqual([{ shortCode: 'WDN', label: 'Withdrawn' }]);
      expect(state.hearings).toEqual([]);
      expect(state.inFlightCount).toBe(3);
      expect(state.pendingBatch).toBeNull();
      expect(state.batchSubmitted).toBe(batchSubmitted);
    });

    // the user went back to search with the browser and searched again before the answer came
    const movedOnState = (): BulkResultingState => {
      const h5 = { id: 'h5' } as BulkResultingHearing;
      const sent = sentState({ inFlightCount: 1 });
      const newFilters = { ...sent.filterOptions, hearingDate: '2024-08-12' };
      return [
        BulkResultingActions.searchBulkResulting({
          filterOptions: newFilters,
          resetSelection: true
        }),
        BulkResultingActions.searchBulkResultingSuccess({
          result: {
            hearings: [h5],
            totalPages: 1,
            totalMatched: 1,
            displayedCount: 1,
            inFlightCount: 1
          },
          filterOptions: newFilters,
          resetSelection: true
        }),
        BulkResultingActions.setHearingsSelection({ hearingIds: ['h5'], selected: true })
      ].reduce((state, action) => bulkResultingReducer(state, action), sent);
    };

    it('should count a late 202 in flight but leave the new search and its selection alone', () => {
      const state = bulkResultingReducer(
        movedOnState(),
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      expect(state.selectedHearingIds).toEqual(['h5']);
      expect(state.hearings).toEqual([{ id: 'h5' }]);
      expect(state.inFlightCount).toBe(3);
      expect(state.submitStatus).toBe('idle');
      expect(state.batchSubmitted).toBeNull();
      expect(state.pendingBatch).toBeNull();
    });

    // the new search answered before the service took the batch, so it still has h2 in it
    const newFilters = (sent: BulkResultingState) => ({
      ...sent.filterOptions,
      hearingDate: '2024-08-12'
    });
    const searchAnswer = (hearings: BulkResultingHearing[]) => ({
      hearings,
      totalPages: 1,
      totalMatched: hearings.length,
      displayedCount: hearings.length,
      inFlightCount: 1
    });
    const h2 = { id: 'h2' } as BulkResultingHearing;
    const h5 = { id: 'h5' } as BulkResultingHearing;

    it('should take a case the 202 took out of the new search and its selection (search, then 202)', () => {
      const sent = sentState({ inFlightCount: 1 });
      const filterOptions = newFilters(sent);
      const before = [
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: true }),
        BulkResultingActions.searchBulkResultingSuccess({
          result: searchAnswer([h2, h5]),
          filterOptions,
          resetSelection: true
        }),
        BulkResultingActions.setHearingsSelection({ hearingIds: ['h2', 'h5'], selected: true }),
        BulkResultingActions.prepareBulkSubmission({ bulkId: 'bulk-2' })
      ].reduce((state, action) => bulkResultingReducer(state, action), sent);
      expect(before.selectedHearingIds).toEqual(['h2', 'h5']);
      expect(before.bulkId).toBe('bulk-2');

      const state = bulkResultingReducer(
        before,
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );

      expect(state.selectedHearingIds).toEqual(['h5']);
      expect(state.hearings).toEqual([h5]);
      expect(state.hearingsById).toEqual({ h5 });
      expect(state.totalMatched).toBe(0);
      // what would be sent has changed, so the next send has a new bulkId
      expect(state.bulkId).toBeNull();
      expect(state.batchSubmitted).toBeNull();
      expect(state.pendingBatch).toBeNull();
    });

    it('should keep the search unanswered at the 202 to be asked again, so its answer cannot bring back a case the 202 took (202, then search)', () => {
      const sent = sentState({ inFlightCount: 1 });
      const filterOptions = newFilters(sent);
      const searching = bulkResultingReducer(
        sent,
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: true })
      );

      const accepted = bulkResultingReducer(
        searching,
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      expect(accepted.pendingSearch).toEqual({ filterOptions, resetSelection: true });
      expect(accepted.selectedHearingIds).toEqual([]);
      expect(accepted.replacingSearch).toBe(true);

      // asked again after the 202 (see refreshSearchOnBatchSubmitted$), the service leaves h2 out
      const state = [
        BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: true }),
        BulkResultingActions.searchBulkResultingSuccess({
          result: searchAnswer([h5]),
          filterOptions,
          resetSelection: true
        })
      ].reduce((current, action) => bulkResultingReducer(current, action), accepted);
      expect(state.hearings).toEqual([h5]);
      expect(state.hearingsById).toEqual({ h5 });
      expect(state.pendingSearch).toBeNull();
    });

    it('should not show a late refusal against the new search', () => {
      const state = bulkResultingReducer(
        movedOnState(),
        BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } })
      );
      expect(state.selectedHearingIds).toEqual(['h5']);
      expect(state.submitStatus).toBe('idle');
      expect(state.submitError).toBeNull();
      expect(state.pendingBatch).toBeNull();
    });

    it('should keep the request after a 503, so trying again replays it with the same bulkId', () => {
      const before = sentState();
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } })
      );
      expect(state.bulkId).toBe('bulk-1');
      expect(state.selectedHearingIds).toBe(before.selectedHearingIds);
      expect(state.results).toBe(before.results);
      expect(state.attendanceType).toBe(before.attendanceType);
      expect(state.pendingBatch).toBeNull();
      expect(state.submitStatus).toBe('failed');
    });

    it('should keep the unanswered batch when the filters are reset, and count its answer', () => {
      const reset = bulkResultingReducer(sentState(), BulkResultingActions.resetBulkResulting());
      expect(reset.pendingBatch).not.toBeNull();
      expect(reset.submitStatus).toBe('idle');

      const state = bulkResultingReducer(
        reset,
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );
      expect(state.inFlightCount).toBe(2);
      expect(state.batchSubmitted).toBeNull();
      expect(state.pendingBatch).toBeNull();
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

    it('should leave an unanswered submission in flight when a new search is made', () => {
      const before = sentState();
      const state = bulkResultingReducer(
        before,
        BulkResultingActions.searchBulkResulting({
          filterOptions: { ...before.filterOptions, hearingDate: '2024-08-12' },
          resetSelection: true
        })
      );
      expect(state.pendingBatch).toBe(before.pendingBatch);
      expect(state.submitStatus).toBe('idle');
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

  describe('resultMoreCases', () => {
    const batchSubmitted: BatchSubmitted = {
      bulkId: 'bulk-1',
      takenCount: 2,
      notTakenHearingIds: []
    };

    // the state Results submitted shows, reached through the accepted batch
    const submittedState = () =>
      bulkResultingReducer(
        sentState({
          filterOptions: {
            ...initialState.filterOptions,
            courtCentre: { id: 'court-1' } as OrganisationUnit,
            hearingDate: '2024-08-13',
            courtRoomId: 'room-1',
            pageNumber: 3
          },
          hearings: [
            { id: 'h1' } as BulkResultingHearing,
            { id: 'h2' } as BulkResultingHearing,
            { id: 'h4' } as BulkResultingHearing
          ],
          hearingsById: {
            h1: { id: 'h1' } as BulkResultingHearing,
            h2: { id: 'h2' } as BulkResultingHearing,
            h4: { id: 'h4' } as BulkResultingHearing
          },
          displayedCount: 3,
          totalMatched: 3,
          attendanceType: AttendanceTypeEnum.BY_VIDEO
        }),
        BulkResultingActions.submitBulkBatchSuccess({ batchSubmitted })
      );

    it('should clear the selection, results, attendance and the accepted batch', () => {
      const state = bulkResultingReducer(submittedState(), BulkResultingActions.resultMoreCases());
      expect(state.selectedHearingIds).toEqual([]);
      expect(state.results).toEqual([]);
      expect(state.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
      expect(state.bulkId).toBeNull();
      expect(state.submitStatus).toBe('idle');
      expect(state.submitError).toBeNull();
      expect(state.batchSubmitted).toBeNull();
      expect(state.submittedResults).toEqual([]);
    });

    it('should keep the last search filters from the first page, so the search can run again', () => {
      const before = submittedState();
      const state = bulkResultingReducer(before, BulkResultingActions.resultMoreCases());
      expect(state.filterOptions).toEqual({ ...before.filterOptions, pageNumber: 1 });
      expect(state.hasSearched).toBe(before.hasSearched);
      // the submitted cases were taken out when the batch was accepted
      expect(state.hearings).toEqual([{ id: 'h4' }]);
      expect(Object.keys(state.hearingsById)).toEqual(['h4']);
      expect(state.inFlightCount).toBe(2);
      expect(state.maxBatchSize).toBe(before.maxBatchSize);
    });
  });
});
