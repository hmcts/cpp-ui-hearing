import { HttpErrorResponse } from '@angular/common/http';
import { AttendanceTypeEnum } from '../../core/model/defendants-attendance';
import {
  BatchSubmission,
  BulkResultingFilters,
  BulkSubmitError,
  BulkTemplateProblem,
  TemplateResultLine
} from '../model';
import { toProblem } from './bulk-resulting.helper';

/**
 * The batch for POST /bulkresulting/batches, or null when anything it needs is missing.
 * Only the properties the contract declares are sent, because the service refuses any other.
 */
export function toBatchSubmission(
  bulkId: string | null,
  filterOptions: BulkResultingFilters | undefined,
  hearingIds: string[],
  template: TemplateResultLine[],
  attendanceType: AttendanceTypeEnum
): BatchSubmission | null {
  const courtCentreId = filterOptions?.courtCentre?.id;
  const hearingDate = filterOptions?.hearingDate;
  if (!bulkId || !courtCentreId || !hearingDate || !hearingIds.length || !template.length) {
    return null;
  }
  return { bulkId, courtCentreId, hearingDate, hearingIds, template, attendanceType };
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

const isTemplateProblems = (value: unknown): value is BulkTemplateProblem[] =>
  Array.isArray(value) &&
  value.every(item => !!item && typeof item === 'object' && typeof item.lineIndex === 'number');

/**
 * The status and problem details of a refused submission. The command answers as text, so
 * the problem body is parsed here.
 */
export function toSubmitError(error: unknown): BulkSubmitError {
  const httpError = error as Partial<HttpErrorResponse> | null;
  const status = typeof httpError?.status === 'number' ? httpError.status : 0;
  const problem = toProblem(httpError?.error);
  const submitError: BulkSubmitError = { status };
  if (problem?.code) {
    submitError.code = problem.code;
  }
  if (isStringArray(problem?.hearingIds)) {
    submitError.hearingIds = problem.hearingIds;
  }
  if (isTemplateProblems(problem?.templateProblems)) {
    submitError.templateProblems = problem.templateProblems;
  }
  return submitError;
}

export const SUBMIT_ERROR_MESSAGES = {
  BATCH_SIZE_EXCEEDED: (maxBatchSize: number) =>
    `You can result up to ${maxBatchSize} cases at a time. Go back and remove some of the selected cases`,
  HEARING_DATE_OUT_OF_RANGE:
    'Hearing date must be today or in the past. Go back to the search and search again',
  COURT_NOT_FOUND: 'The court centre cannot be found. Go back to the search and search again',
  HEARING_NOT_FOUND: 'cannot be found',
  HEARING_NOT_AT_COURT: 'are no longer listed at the selected court centre',
  HEARING_NOT_ON_DATE: 'are no longer listed on the selected hearing date',
  HEARING_NOT_BULK_BUSINESS_TYPE:
    'are no longer listed for a business type that can be resulted in bulk',
  AECB_NOT_SUPPORTED:
    'Results that list a next hearing, such as an adjournment, cannot be shared in bulk yet. Go back and delete the result',
  TEMPLATE_INVALID: 'cannot be shared in bulk for the hearing date. Go back and check the results',
  INVALID_REQUEST:
    'The results could not be shared because the request was not valid. Go back and check the cases and results, then try again',
  NO_HEARINGS_TAKEN:
    'Results are already being shared for all the selected cases. Go back to the search to select other cases',
  BULK_ID_REUSED: 'The results could not be shared. Try again',
  TOO_MANY_RESULTS:
    'The results could not be shared because there are too many hearings at the court on this date to check the selected cases. Try again later, or result the cases individually',
  NOT_PERMITTED: 'You do not have permission to share these results',
  TRY_AGAIN:
    'Sorry, there is a problem with the service. The results may not have been shared. Try again',
  UNAVAILABLE: 'Sorry, there is a problem with the service. Try again later'
};

const HEARING_CHECK_CODES = [
  'HEARING_NOT_FOUND',
  'HEARING_NOT_AT_COURT',
  'HEARING_NOT_ON_DATE',
  'HEARING_NOT_BULK_BUSINESS_TYPE'
] as const;
type HearingCheckCode = (typeof HEARING_CHECK_CODES)[number];

const isHearingCheckCode = (code: string | undefined): code is HearingCheckCode =>
  HEARING_CHECK_CODES.includes(code as HearingCheckCode);

export interface SubmitErrorContext {
  maxBatchSize: number;
  // the defendant name shown for a hearing, when the hearing is known
  defendantName: (hearingId: string) => string | undefined;
  // the template that was sent, to name the results a template problem refers to
  template: TemplateResultLine[];
}

const joinNames = (names: (string | undefined)[]): string =>
  Array.from(new Set(names.filter((name): name is string => !!name))).join(', ');

function toHearingCheckMessage(
  code: HearingCheckCode,
  error: BulkSubmitError,
  context: SubmitErrorContext
) {
  const hearingIds = error.hearingIds ?? [];
  const names = joinNames(hearingIds.map(context.defendantName));
  const count = hearingIds.length || 'some';
  return (
    `The results could not be shared because ${count} selected case(s) ` +
    `${SUBMIT_ERROR_MESSAGES[code]}${names ? ` (${names})` : ''}. ` +
    'Go back and remove them, then try again'
  );
}

function toTemplateInvalidMessage(error: BulkSubmitError, context: SubmitErrorContext): string {
  const labels = joinNames(
    (error.templateProblems ?? []).map(problem => context.template[problem.lineIndex]?.resultLabel)
  );
  return `The results could not be shared because ${labels || 'one or more results'} ${
    SUBMIT_ERROR_MESSAGES.TEMPLATE_INVALID
  }`;
}

function toBadRequestMessage(error: BulkSubmitError, context: SubmitErrorContext): string {
  const { code } = error;
  if (isHearingCheckCode(code)) {
    return toHearingCheckMessage(code, error, context);
  }
  switch (code) {
    case 'BATCH_SIZE_EXCEEDED':
      return SUBMIT_ERROR_MESSAGES.BATCH_SIZE_EXCEEDED(context.maxBatchSize);
    case 'HEARING_DATE_OUT_OF_RANGE':
      return SUBMIT_ERROR_MESSAGES.HEARING_DATE_OUT_OF_RANGE;
    case 'COURT_NOT_FOUND':
      return SUBMIT_ERROR_MESSAGES.COURT_NOT_FOUND;
    case 'AECB_NOT_SUPPORTED':
      return SUBMIT_ERROR_MESSAGES.AECB_NOT_SUPPORTED;
    case 'TEMPLATE_INVALID':
      return toTemplateInvalidMessage(error, context);
    default:
      return SUBMIT_ERROR_MESSAGES.INVALID_REQUEST;
  }
}

/**
 * The message shown on the warning screen for a refused submission. A 503, or no answer at
 * all, may follow a batch the service recorded, so the user is asked to try again: the same
 * bulkId is sent and the service settles it as a replay.
 */
export function toSubmitErrorMessage(
  error: BulkSubmitError | null,
  context: SubmitErrorContext
): string | null {
  if (!error) {
    return null;
  }
  switch (error.status) {
    case 400:
      return toBadRequestMessage(error, context);
    case 401:
    case 403:
      return SUBMIT_ERROR_MESSAGES.NOT_PERMITTED;
    case 409:
      return error.code === 'NO_HEARINGS_TAKEN'
        ? SUBMIT_ERROR_MESSAGES.NO_HEARINGS_TAKEN
        : SUBMIT_ERROR_MESSAGES.BULK_ID_REUSED;
    case 422:
      return SUBMIT_ERROR_MESSAGES.TOO_MANY_RESULTS;
    case 0:
    case 503:
    case 504:
      return SUBMIT_ERROR_MESSAGES.TRY_AGAIN;
    default:
      return SUBMIT_ERROR_MESSAGES.UNAVAILABLE;
  }
}
