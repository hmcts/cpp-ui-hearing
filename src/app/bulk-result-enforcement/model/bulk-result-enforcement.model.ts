import { OrganisationUnit, RotaBusinessType } from '@cpp/reference-data';

export type BulkResultEnforcementSessionType = 'ANY' | 'AM' | 'PM' | 'AD';

export const MAX_BULK_RESULT_ENFORCEMENT_SELECTION = 100;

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
  hearings: BulkResultEnforcementHearing[];
}

export interface BulkResultEnforcementVM {
  sections: BulkResultEnforcementCourtRoomSection[];
  totalNumber: number;
  totalMatched: number;
  totalPages: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
}

export interface BulkResultEnforcementState {
  filterOptions: BulkResultEnforcementFilters;
  hearings: BulkResultEnforcementHearing[];
  hearingsById: Record<string, BulkResultEnforcementHearing>;
  totalPages: number;
  totalMatched: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
  businessTypes: RotaBusinessType[];
}

export interface BulkResultEnforcementApiCase {
  caseId: string;
}

export interface BulkResultEnforcementApiHearing {
  hearingId: string;
  cases: BulkResultEnforcementApiCase[];
  hearingType: string;
  businessType: string;
  defendantName: string;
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
  totalPages: number;
  totalMatched: number;
}
