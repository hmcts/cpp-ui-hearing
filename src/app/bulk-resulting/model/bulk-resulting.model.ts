import { OrganisationUnit } from '@cpp/reference-data';
import { ParsedResult } from '../../results/results.interfaces';

export type BulkResultingSessionType = 'ANY' | 'AM' | 'PM' | 'AD';

export const MAX_BULK_RESULTING_SELECTION = 100;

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
  courtRoomName: string;
  judiciary?: string;
  hearingType: string;
  defendantName: string;
  dateOfBirth: string;
  accountNumber: string;
  urn: string;
  offences: string[];
}

export interface BulkResultingCourtRoomSection {
  key: string;
  hearingDate: string;
  courtRoomName: string;
  judiciary?: string;
  hearings: BulkResultingHearing[];
}

export interface BulkResultingVM {
  sections: BulkResultingCourtRoomSection[];
  totalNumber: number;
  totalMatched: number;
  totalPages: number;
  selectedHearingIds: string[];
  hasSearched: boolean;
}

export interface BulkResultingState {
  filterOptions: BulkResultingFilters;
  hearings: BulkResultingHearing[];
  hearingsById: Record<string, BulkResultingHearing>;
  totalPages: number;
  totalMatched: number;
  selectedHearingIds: string[];
  parsedActionResult: ParsedResult | null;
  parseActionError: string | null;
  hasSearched: boolean;
}

export interface BulkResultingApiHearing {
  hearingId: string;
  hearingType: string;
  defendantName: string;
  dateOfBirth: string;
  accountNumber: string;
  urn: string;
  offenceTitles: string[];
}

export interface BulkResultingHearingGroup {
  courtRoomId: string;
  courtRoomName: string;
  hearingDate: string;
  hearings: BulkResultingApiHearing[];
}

export interface BulkResultingHearingsResponse {
  groups: BulkResultingHearingGroup[];
  totalPages: number;
  totalMatched: number;
}
