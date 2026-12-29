import { OrganisationUnit } from '@cpp/reference-data';
import { AttendanceTypeEnum } from '../../core';
import { DraftResultPrompt, ParsedResult, PromptChoice } from '../../results/results.interfaces';

export type BulkResultEnforcementSessionType = 'ANY' | 'AM' | 'PM' | 'AD';

export interface BulkResultEnforcementFilters {
  courtCentre?: OrganisationUnit;
  courtRoomId?: string;
  hearingDate?: string;
  businessType?: string;
  courtSession?: BulkResultEnforcementSessionType;
  pageNumber?: number;
  pageSize?: number;
}

export interface BulkResultEnforcementHearing {
  id: string;
  caseId: string;
  hearingDate: string;
  courtRoomId: string;
  courtRoomName: string;
  judiciary?: string;
  hearingType: string;
  businessType: string;
  defendantName: string;
  firstName?: string;
  lastName?: string;
  organisationName?: string;
  dateOfBirth: string;
  accountNumber: string;
  urn: string;
  offences: string[];
  failedToShare: boolean;
}

export interface BulkResultEnforcementCourtRoomSection {
  key: string;
  hearingDate: string;
  courtRoomName: string;
  judiciary?: string;
  failedToShare: boolean;
  hearings: BulkResultEnforcementHearing[];
}

export interface BulkResultEnforcementVM {
  sections: BulkResultEnforcementCourtRoomSection[];
  totalNumber: number;
  totalMatched: number;
  totalPages: number;
  pageSize: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
  inFlightCount: number;
}

export interface BulkResultEnforcementApiOffence {
  offenceId: string;
  offenceCode: string;
  offenceTitle: string;
}

export interface BulkResultEnforcementApiDefendant {
  defendantId: string;
  firstName?: string;
  lastName?: string;
  organisationName?: string;
  dateOfBirth?: string;
  offences?: BulkResultEnforcementApiOffence[];
}

export interface BulkResultEnforcementApiCase {
  caseId: string;
  urn?: string;
  accountNumber?: string;
  defendants?: BulkResultEnforcementApiDefendant[];
}

export interface BulkResultEnforcementApiHearing {
  hearingId: string;
  cases: BulkResultEnforcementApiCase[];
  hearingType: string;
  businessType: string;
  defendantName: string;
  firstName?: string;
  lastName?: string;
  organisationName?: string;
  dateOfBirth: string;
  accountNumber: string;
  urn: string;
  offenceTitles: string[];
  failedToShare: boolean;
}

export interface BulkResultEnforcementHearingGroup {
  courtRoomId: string;
  courtRoomName: string;
  hearingDate: string;
  hearings: BulkResultEnforcementApiHearing[];
}

export interface BulkResultEnforcementHearingsResponse {
  groups: BulkResultEnforcementHearingGroup[];
  page?: number;
  pageSize?: number;
  totalPages: number;
  totalMatched: number;
  displayedCount?: number;
  inFlightCount: number;
}

export interface BulkResultingConfigResponse {
  maxBatchSize: number;
}

export interface BulkResultEnforcementResultDefinition {
  id: string;
  label: string;
  shortCode: string;
}

export interface BulkResultEnforcementResultDefinitionsResponse {
  resultDefinitions: BulkResultEnforcementResultDefinition[];
}

export interface BulkResultEnforcementChildResultPrompts {
  shortCode: string;
  label: string;
  path: string[];
  resolvedResult: ParsedResult | null;
  resolvedResultLabel: string | null;
  promptChoices: PromptChoice[];
  resultPrompts: DraftResultPrompt[];
  enteredResultPrompts: DraftResultPrompt[];
  resolveResultError: string | null;
}

export interface BulkResultEnforcementResolvedResult {
  id: string;
  shortCode: string | null;
  resolvedResult: ParsedResult | null;
  resolvedResultLabel: string | null;
  promptChoices: PromptChoice[];
  resultPrompts: DraftResultPrompt[];
  enteredResultPrompts: DraftResultPrompt[];
  resolveResultError: string | null;
  childrenResolved: boolean;
  children: BulkResultEnforcementChildResultPrompts[];
}

export interface TemplatePrompt {
  id: string;
  promptRef: string;
  label: string;
  value: string;
  welshValue?: string;
}

export interface TemplateResultLine {
  lineId: string;
  childLineIds?: string[];
  resultDefinitionId: string;
  shortCode: string;
  resultLabel: string;
  level: 'CASE' | 'DEFENDANT' | 'OFFENCE';
  category: 'A' | 'I' | 'F';
  nonStandaloneAncillaryResult?: boolean;
  autoPopulateBooleanResult?: string;
  prompts: TemplatePrompt[];
}

export interface BatchSubmission {
  bulkId: string;
  courtCentreId: string;
  hearingDate: string;
  hearingIds: string[];
  template: TemplateResultLine[];
  attendanceType: AttendanceTypeEnum;
}

export interface BatchSubmitted {
  bulkId: string;
  takenCount: number;
  notTakenHearingIds: string[];
}

export interface BatchSubmissionProblem {
  code?: string;
  templateProblems?: { lineIndex: number; check: string; field: string }[];
  title?: string;
  detail?: string;
  status?: number;
}
