import { HttpErrorResponse } from '@angular/common/http';
import { OrganisationUnit } from '@cpp/reference-data';
import { AttendanceTypeEnum } from '../../../core/model/defendants-attendance';
import { BulkSubmitError, TemplateResultLine } from '../../model';
import {
  SubmitErrorContext,
  SUBMIT_ERROR_MESSAGES,
  toBatchSubmission,
  toSubmitError,
  toSubmitErrorMessage
} from '../bulk-result-submission.helper';

const line = { lineId: 'l1', resultLabel: 'Withdrawn' } as TemplateResultLine;

const context: SubmitErrorContext = {
  maxBatchSize: 100,
  defendantName: hearingId =>
    (({ h1: 'Alan TESTENFONE', h2: 'ACME Ltd' } as Record<string, string>)[hearingId]),
  template: [line, { lineId: 'l2', resultLabel: 'Text' } as TemplateResultLine]
};

// the command answers as text, so a refusal carries its problem as a JSON string
const httpError = (status: number, body?: object) =>
  new HttpErrorResponse({ status, error: body ? JSON.stringify(body) : null });

describe('bulk result submission helper', () => {
  describe('toBatchSubmission', () => {
    it('should build the batch from the court, date, cases, results and attendance', () => {
      expect(
        toBatchSubmission(
          'bulk-1',
          { courtCentre: { id: 'court-1' } as OrganisationUnit, hearingDate: '2024-08-13' },
          ['h1'],
          [line],
          AttendanceTypeEnum.IN_PERSON
        )
      ).toEqual({
        bulkId: 'bulk-1',
        courtCentreId: 'court-1',
        hearingDate: '2024-08-13',
        hearingIds: ['h1'],
        template: [line],
        attendanceType: 'IN_PERSON'
      });
    });

    it('should give nothing without a bulkId', () => {
      expect(
        toBatchSubmission(
          null,
          { courtCentre: { id: 'court-1' } as OrganisationUnit, hearingDate: '2024-08-13' },
          ['h1'],
          [line],
          AttendanceTypeEnum.NOT_PRESENT
        )
      ).toBeNull();
    });
  });

  describe('toSubmitError', () => {
    it('should read the code and the hearings from a hearing check problem', () => {
      expect(
        toSubmitError(
          httpError(400, { status: 400, code: 'HEARING_NOT_AT_COURT', hearingIds: ['h1', 'h2'] })
        )
      ).toEqual({ status: 400, code: 'HEARING_NOT_AT_COURT', hearingIds: ['h1', 'h2'] });
    });

    it('should read the template problems', () => {
      const templateProblems = [
        {
          lineIndex: 0,
          check: 'NEXT_HEARING_RESULT',
          field: 'shortCode',
          hearingDate: '2024-08-13'
        }
      ];
      expect(
        toSubmitError(httpError(400, { code: 'AECB_NOT_SUPPORTED', templateProblems }))
      ).toEqual({ status: 400, code: 'AECB_NOT_SUPPORTED', templateProblems });
    });

    it('should read a problem that is already an object', () => {
      expect(
        toSubmitError(new HttpErrorResponse({ status: 409, error: { code: 'BULK_ID_REUSED' } }))
      ).toEqual({ status: 409, code: 'BULK_ID_REUSED' });
    });

    it('should keep only the status when the body is not a problem', () => {
      expect(toSubmitError(new HttpErrorResponse({ status: 503, error: '<html>' }))).toEqual({
        status: 503
      });
    });

    it('should give status 0 when the service did not answer', () => {
      expect(toSubmitError(new Error('timeout'))).toEqual({ status: 0 });
    });
  });

  describe('toSubmitErrorMessage', () => {
    const message = (error: BulkSubmitError) => toSubmitErrorMessage(error, context);

    it('should give no message without an error', () => {
      expect(toSubmitErrorMessage(null, context)).toBeNull();
    });

    it.each([
      ['BATCH_SIZE_EXCEEDED', SUBMIT_ERROR_MESSAGES.BATCH_SIZE_EXCEEDED(100)],
      ['HEARING_DATE_OUT_OF_RANGE', SUBMIT_ERROR_MESSAGES.HEARING_DATE_OUT_OF_RANGE],
      ['COURT_NOT_FOUND', SUBMIT_ERROR_MESSAGES.COURT_NOT_FOUND],
      ['AECB_NOT_SUPPORTED', SUBMIT_ERROR_MESSAGES.AECB_NOT_SUPPORTED],
      ['INVALID_REQUEST', SUBMIT_ERROR_MESSAGES.INVALID_REQUEST],
      [undefined, SUBMIT_ERROR_MESSAGES.INVALID_REQUEST]
    ])('should explain a 400 %s', (code, expected) => {
      expect(message({ status: 400, code })).toBe(expected);
    });

    it.each([
      ['HEARING_NOT_FOUND', SUBMIT_ERROR_MESSAGES.HEARING_NOT_FOUND],
      ['HEARING_NOT_AT_COURT', SUBMIT_ERROR_MESSAGES.HEARING_NOT_AT_COURT],
      ['HEARING_NOT_ON_DATE', SUBMIT_ERROR_MESSAGES.HEARING_NOT_ON_DATE],
      ['HEARING_NOT_BULK_BUSINESS_TYPE', SUBMIT_ERROR_MESSAGES.HEARING_NOT_BULK_BUSINESS_TYPE]
    ])('should name the cases a 400 %s refused', (code, reason) => {
      expect(message({ status: 400, code, hearingIds: ['h1', 'h2', 'unknown'] })).toBe(
        `The results could not be shared because 3 selected case(s) ${reason} ` +
          '(Alan TESTENFONE, ACME Ltd). Go back and remove them, then try again'
      );
    });

    it('should explain a hearing check refusal that names no hearing', () => {
      expect(message({ status: 400, code: 'HEARING_NOT_FOUND' })).toBe(
        `The results could not be shared because some selected case(s) ${SUBMIT_ERROR_MESSAGES.HEARING_NOT_FOUND}. ` +
          'Go back and remove them, then try again'
      );
    });

    it('should name each result a 400 TEMPLATE_INVALID refused, once', () => {
      expect(
        message({
          status: 400,
          code: 'TEMPLATE_INVALID',
          templateProblems: [
            { lineIndex: 1, check: 'A', field: 'prompts[0].value' },
            { lineIndex: 1, check: 'B', field: 'prompts[1].value' }
          ]
        })
      ).toBe(
        `The results could not be shared because Text ${SUBMIT_ERROR_MESSAGES.TEMPLATE_INVALID}`
      );
    });

    it('should explain a 400 TEMPLATE_INVALID whose lines are not known', () => {
      expect(message({ status: 400, code: 'TEMPLATE_INVALID' })).toBe(
        `The results could not be shared because one or more results ${SUBMIT_ERROR_MESSAGES.TEMPLATE_INVALID}`
      );
    });

    it('should explain a 409 NO_HEARINGS_TAKEN', () => {
      expect(message({ status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1'] })).toBe(
        SUBMIT_ERROR_MESSAGES.NO_HEARINGS_TAKEN
      );
    });

    it('should explain a 409 BULK_ID_REUSED', () => {
      expect(message({ status: 409, code: 'BULK_ID_REUSED' })).toBe(
        SUBMIT_ERROR_MESSAGES.BULK_ID_REUSED
      );
    });

    it('should explain a 422', () => {
      expect(message({ status: 422, code: 'TOO_MANY_RESULTS' })).toBe(
        SUBMIT_ERROR_MESSAGES.TOO_MANY_RESULTS
      );
    });

    it.each([401, 403])('should explain a %s', status => {
      expect(message({ status })).toBe(SUBMIT_ERROR_MESSAGES.NOT_PERMITTED);
    });

    it.each([503, 504, 0])('should ask the user to try again after a %s', status => {
      expect(message({ status })).toBe(SUBMIT_ERROR_MESSAGES.TRY_AGAIN);
    });

    it.each([500, 502])('should say the service has a problem after a %s', status => {
      expect(message({ status })).toBe(SUBMIT_ERROR_MESSAGES.UNAVAILABLE);
    });
  });
});
