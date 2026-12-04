import { OrganisationUnit } from '@cpp/reference-data';
import {
  getBatchSubmission,
  getBatchSubmitted,
  getBulkAttendanceType,
  getIsSubmitting,
  getResultsSubmittedVM,
  getSubmitErrors,
  SUBMIT_BUTTON_ID
} from '../bulk-resulting.selectors';
import { BulkResultingFeatureState } from '../../bulk-resulting.state';
import { AttendanceTypeEnum } from '../../../../core/model/defendants-attendance';
import {
  BatchSubmitted,
  BulkParsedResult,
  BulkPendingBatch,
  BulkResultEntry,
  BulkResultingHearing,
  BulkResultingState
} from '../../../model';
import { SUBMIT_ERROR_MESSAGES } from '../../../utils/bulk-result-submission.helper';

const savedResult = (id: string, shortCode: string, label: string): BulkResultEntry => ({
  id,
  shortCode,
  label,
  status: 'saved',
  parsedResult: {
    resultDefinitionId: `${shortCode}-def`,
    shortCode,
    label,
    resultLevel: 'C',
    category: 'F',
    promptChoices: []
  } as unknown as BulkParsedResult,
  resultPrompts: [],
  errorMessage: null
});

const buildState = (overrides: Partial<BulkResultingState> = {}) =>
  ({
    bulkResulting: {
      filterOptions: {
        courtCentre: { id: 'court-1', oucode: 'B01LY00' } as OrganisationUnit,
        hearingDate: '2024-08-13'
      },
      hearingsById: {
        h1: { id: 'h1', defendantName: 'Alan TESTENFONE' } as BulkResultingHearing,
        h2: { id: 'h2', defendantName: 'ACME Ltd' } as BulkResultingHearing
      },
      selectedHearingIds: ['h1', 'h2'],
      maxBatchSize: 100,
      results: [savedResult('r1', 'WDN', 'Withdrawn'), savedResult('r2', 'TEXT', 'Text')],
      attendanceType: AttendanceTypeEnum.NOT_PRESENT,
      bulkId: 'bulk-1',
      submitStatus: 'idle',
      submitError: null,
      batchSubmitted: null,
      ...overrides
    }
  } as unknown as BulkResultingFeatureState);

describe('bulkResultingSelectors: submission', () => {
  it('should default the attendance to Not present', () => {
    expect(getBulkAttendanceType({ bulkResulting: {} } as BulkResultingFeatureState)).toBe(
      AttendanceTypeEnum.NOT_PRESENT
    );
  });

  it('should build the batch with only the properties the contract declares', () => {
    const submission = getBatchSubmission(
      buildState({ attendanceType: AttendanceTypeEnum.BY_VIDEO })
    );

    expect(submission).toEqual({
      bulkId: 'bulk-1',
      courtCentreId: 'court-1',
      hearingDate: '2024-08-13',
      hearingIds: ['h1', 'h2'],
      template: [
        {
          lineId: 'r1',
          resultDefinitionId: 'WDN-def',
          shortCode: 'WDN',
          resultLabel: 'Withdrawn',
          level: 'CASE',
          category: 'F',
          prompts: []
        },
        {
          lineId: 'r2',
          resultDefinitionId: 'TEXT-def',
          shortCode: 'TEXT',
          resultLabel: 'Text',
          level: 'CASE',
          category: 'F',
          prompts: []
        }
      ],
      attendanceType: 'BY_VIDEO'
    });
    expect(Object.keys(submission ?? {}).sort()).toEqual(
      ['attendanceType', 'bulkId', 'courtCentreId', 'hearingDate', 'hearingIds', 'template'].sort()
    );
  });

  it.each<[string, Partial<BulkResultingState>]>([
    ['there is no bulkId', { bulkId: null }],
    ['no case is selected', { selectedHearingIds: [] }],
    ['there is no saved result', { results: [] }],
    ['the court centre is not known', { filterOptions: { hearingDate: '2024-08-13' } }],
    [
      'the hearing date is not known',
      { filterOptions: { courtCentre: { id: 'court-1' } as OrganisationUnit } }
    ]
  ])('should give no batch when %s', (_, overrides) => {
    expect(getBatchSubmission(buildState(overrides))).toBeNull();
  });

  it('should say whether the batch is in flight', () => {
    expect(getIsSubmitting(buildState({ submitStatus: 'submitting' }))).toBe(true);
    expect(getIsSubmitting(buildState({ submitStatus: 'failed' }))).toBe(false);
  });

  it('should count a batch sent for earlier cases as in flight until it is answered', () => {
    const pendingBatch = { submission: { bulkId: 'bulk-0' }, results: [] } as BulkPendingBatch;
    expect(getIsSubmitting(buildState({ submitStatus: 'idle', pendingBatch }))).toBe(true);
  });

  it('should give the accepted batch', () => {
    const batchSubmitted: BatchSubmitted = {
      bulkId: 'bulk-1',
      takenCount: 2,
      notTakenHearingIds: []
    };
    expect(getBatchSubmitted(buildState({ batchSubmitted }))).toBe(batchSubmitted);
  });

  describe('getSubmitErrors', () => {
    it('should give no error before a refusal', () => {
      expect(getSubmitErrors(buildState())).toEqual([]);
    });

    it('should link a refusal to the Continue and share results button', () => {
      expect(
        getSubmitErrors(
          buildState({ submitError: { status: 503, code: 'DEPENDENCY_UNAVAILABLE' } })
        )
      ).toEqual([{ id: SUBMIT_BUTTON_ID, message: SUBMIT_ERROR_MESSAGES.TRY_AGAIN }]);
    });

    it('should use the batch size the service allows', () => {
      const [error] = getSubmitErrors(
        buildState({ maxBatchSize: 50, submitError: { status: 400, code: 'BATCH_SIZE_EXCEEDED' } })
      );
      expect(error.message).toBe(SUBMIT_ERROR_MESSAGES.BATCH_SIZE_EXCEEDED(50));
    });

    it('should name the defendants of the hearings a hearing check refused', () => {
      const [error] = getSubmitErrors(
        buildState({
          submitError: { status: 400, code: 'HEARING_NOT_ON_DATE', hearingIds: ['h2'] }
        })
      );
      expect(error.message).toContain('1 selected case(s)');
      expect(error.message).toContain('ACME Ltd');
      expect(error.message).not.toContain('Alan TESTENFONE');
    });

    it('should name the results a template problem refers to', () => {
      const [error] = getSubmitErrors(
        buildState({
          submitError: {
            status: 400,
            code: 'TEMPLATE_INVALID',
            templateProblems: [
              {
                lineIndex: 1,
                check: 'RESULT_LABEL',
                field: 'resultLabel',
                hearingDate: '2024-08-13'
              }
            ]
          }
        })
      );
      expect(error.message).toContain('Text');
      expect(error.message).not.toContain('Withdrawn');
    });
  });

  describe('getResultsSubmittedVM', () => {
    it('should be null until a batch is accepted', () => {
      expect(getResultsSubmittedVM(buildState({ batchSubmitted: null }))).toBeNull();
    });

    it('should count the cases taken and name the submitted results in order', () => {
      expect(
        getResultsSubmittedVM(
          buildState({
            batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: [] },
            submittedResults: [
              { shortCode: 'WDN', label: 'Withdrawn' },
              { shortCode: 'TEXT', label: 'Text' }
            ]
          })
        )
      ).toEqual({ takenCount: 2, resultLabels: ['Withdrawn', 'Text'], notTakenCount: 0 });
    });

    it('should count the cases another submission was already sharing', () => {
      expect(
        getResultsSubmittedVM(
          buildState({
            batchSubmitted: { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: ['h2', 'h3'] },
            submittedResults: [{ shortCode: 'WDN', label: 'Withdrawn' }]
          })
        )?.notTakenCount
      ).toBe(2);
    });
  });
});
