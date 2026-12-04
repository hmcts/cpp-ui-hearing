import { OrganisationUnit } from '@cpp/reference-data';
import { AttendanceTypeEnum } from '../../core/model/defendants-attendance';
import {
  BulkResultDefinition,
  BulkResultDefinitionsStatus,
  BulkResultEntry
} from './bulk-resulting-results.model';
import {
  BatchSubmitted,
  BulkPendingBatch,
  BulkSubmittedResult,
  BulkSubmitError,
  BulkSubmitStatus,
  BulkTemplateProblem
} from './bulk-resulting-submission.model';

export type BulkResultingSessionType = 'ANY' | 'AM' | 'PM' | 'AD';

// Selection cap used until GET /bulkresulting/config answers, or when it cannot be read
export const DEFAULT_MAX_BATCH_SIZE = 100;

// Rota business types the bulk resulting service accepts as a search filter. Reference
// data does not yet flag them, so the codes are listed here.
export const BULK_RESULTING_BUSINESS_TYPE_CODES = ['ENF', 'ENF_AUTO'];

export interface BulkResultingFilters {
  courtCentre?: OrganisationUnit;
  courtRoomId?: string;
  hearingDate?: string;
  businessType?: string;
  courtSession?: BulkResultingSessionType;
  pageNumber?: number;
  pageSize?: number;
}

export interface BulkResultingHearing {
  id: string;
  hearingDate: string;
  courtRoomId: string;
  courtRoomName?: string;
  // the rota business type code, e.g. ENF
  businessType?: string;
  // what the Business type column shows: the code's description from reference data
  businessTypeDescription?: string;
  hearingType?: string;
  failedToShare: boolean;
  defendantName: string;
  isOrganisation: boolean;
  dateOfBirth?: string;
  accountNumber?: string;
  urn?: string;
  offences: string[];
  cases: BulkResultingApiCase[];
}

export interface BulkResultingCourtRoomSection {
  key: string;
  hearingDate: string;
  courtRoomName?: string;
  failedToShare: boolean;
  hearings: BulkResultingHearing[];
}

export interface BulkResultingSearchResult {
  hearings: BulkResultingHearing[];
  totalPages: number;
  totalMatched: number;
  displayedCount: number;
  inFlightCount: number;
}

export interface BulkResultingSearchRequest {
  filterOptions: BulkResultingFilters;
  resetSelection?: boolean;
}

export interface BulkResultingSearchError {
  status: number;
  code?: string;
}

export interface BulkResultingVM {
  sections: BulkResultingCourtRoomSection[];
  totalNumber: number;
  totalMatched: number;
  totalPages: number;
  inFlightCount: number;
  selectedHearingIds: string[];
  maxBatchSize: number;
  hasSearched: boolean;
  // a search for new filters is unanswered, so there is nothing to select yet
  isSearching: boolean;
  searchErrorMessage: string | null;
}

export interface BulkResultingState {
  filterOptions: BulkResultingFilters;
  hearings: BulkResultingHearing[];
  hearingsById: Record<string, BulkResultingHearing>;
  totalPages: number;
  totalMatched: number;
  displayedCount: number;
  inFlightCount: number;
  selectedHearingIds: string[];
  maxBatchSize: number;
  resultDefinitions: BulkResultDefinition[];
  resultDefinitionsStatus: BulkResultDefinitionsStatus;
  // the hearing date the result definitions were read for
  resultDefinitionsDate: string | null;
  results: BulkResultEntry[];
  hasSearched: boolean;
  // a search for new filters is unanswered: the earlier rows and selection are cleared and
  // nothing can be selected, paged or resulted until it answers
  replacingSearch: boolean;
  searchError: BulkResultingSearchError | null;
  // the search asked for and not yet answered, so it can be asked again when an accepted
  // batch makes its answer out of date
  pendingSearch: BulkResultingSearchRequest | null;
  // the attendance recorded for every selected case (CRA-398)
  attendanceType: AttendanceTypeEnum;
  // made on reaching the warning screen, kept for a resend and cleared by any change to the
  // cases, results or attendance (POST /bulkresulting/batches)
  bulkId: string | null;
  submitStatus: BulkSubmitStatus;
  submitError: BulkSubmitError | null;
  batchSubmitted: BatchSubmitted | null;
  // the results of the accepted batch, for Results submitted (CRA-399)
  submittedResults: BulkSubmittedResult[];
  // the batch sent and not yet answered, so its answer is applied to what was sent
  pendingBatch: BulkPendingBatch | null;
}

// GET /bulkresulting/hearings response, contract 0.2.0 (HearingSearchResponse)
export interface BulkResultingHearingsResponse {
  page: number;
  pageSize: number;
  totalPages: number;
  totalMatched: number;
  displayedCount: number;
  inFlightCount: number;
  groups: BulkResultingHearingGroup[];
}

export interface BulkResultingHearingGroup {
  hearingDate: string;
  courtRoomId: string;
  courtRoomName?: string;
  hearings: BulkResultingApiHearing[];
}

export interface BulkResultingApiHearing {
  hearingId: string;
  hearingType?: string;
  // the rota business type code (ENF, ENF_AUTO), required from contract 0.2.0; the
  // rota description is shown, or the code when reference data has no description
  businessType: string;
  failedToShare: boolean;
  defendantName?: string;
  firstName?: string;
  lastName?: string;
  organisationName?: string;
  dateOfBirth?: string;
  accountNumber?: string;
  urn?: string;
  offenceTitles: string[];
  cases: BulkResultingApiCase[];
}

export interface BulkResultingApiCase {
  caseId: string;
  urn?: string;
  accountNumber?: string;
  defendants: BulkResultingApiDefendant[];
}

export interface BulkResultingApiDefendant {
  defendantId: string;
  firstName?: string;
  lastName?: string;
  organisationName?: string;
  dateOfBirth?: string;
  offences: BulkResultingApiOffence[];
}

export interface BulkResultingApiOffence {
  offenceId: string;
  offenceCode?: string;
  offenceTitle?: string;
}

// GET /bulkresulting/config response, contract 0.2.0 (BulkResultingConfig)
export interface BulkResultingConfig {
  maxBatchSize: number;
}

// RFC 9457 problem details returned by the bulk resulting service
export interface BulkResultingProblem {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  // POST /bulkresulting/batches: HearingCheckProblem and NoHearingsTakenProblem
  hearingIds?: string[];
  // POST /bulkresulting/batches: TemplateRefusalProblem
  templateProblems?: BulkTemplateProblem[];
}
