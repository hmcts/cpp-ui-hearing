import { AttendanceTypeEnum } from '../../core/model/defendants-attendance';
import { TemplateResultLine } from './bulk-resulting-template.model';

// The attendance recorded for every selected case unless the user chooses another (CRA-398)
export const DEFAULT_BULK_ATTENDANCE_TYPE = AttendanceTypeEnum.NOT_PRESENT;

// POST /bulkresulting/batches request, contract 0.2.0 (BatchSubmission, additionalProperties: false)
export interface BatchSubmission {
  bulkId: string;
  courtCentreId: string;
  hearingDate: string;
  hearingIds: string[];
  template: TemplateResultLine[];
  // contract 0.2.0 AttendanceType has the same values as AttendanceTypeEnum
  attendanceType: AttendanceTypeEnum;
}

// POST /bulkresulting/batches 202 response, contract 0.2.0 (BatchSubmitted)
export interface BatchSubmitted {
  bulkId: string;
  takenCount: number;
  notTakenHearingIds: string[];
}

// a result of an accepted batch, kept for Results submitted once the journey is cleared
export interface BulkSubmittedResult {
  shortCode: string;
  label: string;
}

// a batch sent and not yet answered: the request and the results it was built from
export interface BulkPendingBatch {
  submission: BatchSubmission;
  results: BulkSubmittedResult[];
}

// contract 0.2.0 TemplateProblem, the fields used
export interface BulkTemplateProblem {
  lineIndex: number;
  check: string;
  field: string;
  expected?: string;
  sent?: string;
  hearingDate?: string;
}

/**
 * idle: not sent since the cases, results or attendance last changed
 * submitting: the batch has been sent and the service has not answered; the cases, results
 *   and attendance cannot be changed until it does
 * failed: the service refused the batch, or could not be reached; submitError says why
 * submitted: the service accepted the batch; batchSubmitted holds its answer and the cases,
 *   results and attendance are cleared
 */
export type BulkSubmitStatus = 'idle' | 'submitting' | 'failed' | 'submitted';

export interface BulkSubmitError {
  status: number;
  code?: string;
  // the hearings named by HEARING_NOT_* or NO_HEARINGS_TAKEN
  hearingIds?: string[];
  // the template lines refused by TEMPLATE_INVALID or AECB_NOT_SUPPORTED
  templateProblems?: BulkTemplateProblem[];
}

// Results submitted (CRA-399)
export interface BulkResultsSubmittedVM {
  takenCount: number;
  // the labels of the submitted results, in the order they were added
  resultLabels: string[];
  // the cases another submission was already sharing, so this batch did not take them
  notTakenCount: number;
}
