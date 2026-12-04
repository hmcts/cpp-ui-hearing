import { HttpErrorResponse } from '@angular/common/http';
import { getCPPDate } from '../../core';
import {
  BulkResultingApiHearing,
  BulkResultingCourtRoomSection,
  BulkResultingHearing,
  BulkResultingHearingGroup,
  BulkResultingHearingsResponse,
  BulkResultingProblem,
  BulkResultingSearchError,
  BulkResultingSearchResult
} from '../model';

const ORGANISATION_SUFFIX = ' (C)';

export function toDefendantName(hearing: BulkResultingApiHearing): string {
  if (hearing.organisationName) {
    return hearing.organisationName;
  }
  const name = [hearing.firstName, hearing.lastName].filter(part => !!part).join(' ');
  if (name) {
    return name;
  }
  const fallback = hearing.defendantName ?? '';
  return fallback.endsWith(ORGANISATION_SUFFIX)
    ? fallback.slice(0, -ORGANISATION_SUFFIX.length)
    : fallback;
}

export function toBulkResultingHearing(
  group: BulkResultingHearingGroup,
  hearing: BulkResultingApiHearing
): BulkResultingHearing {
  const isOrganisation = !!hearing.organisationName;
  return {
    id: hearing.hearingId,
    hearingDate: group.hearingDate,
    courtRoomId: group.courtRoomId,
    courtRoomName: group.courtRoomName,
    businessType: hearing.businessType,
    hearingType: hearing.hearingType,
    failedToShare: hearing.failedToShare === true,
    defendantName: toDefendantName(hearing),
    isOrganisation,
    dateOfBirth: isOrganisation ? undefined : hearing.dateOfBirth,
    accountNumber: hearing.accountNumber,
    urn: hearing.urn,
    offences: hearing.offenceTitles ?? [],
    cases: hearing.cases ?? []
  };
}

export function toSearchResult(response: BulkResultingHearingsResponse): BulkResultingSearchResult {
  const hearings = (response.groups ?? []).reduce<BulkResultingHearing[]>(
    (all, group) =>
      all.concat((group.hearings ?? []).map(hearing => toBulkResultingHearing(group, hearing))),
    []
  );
  return {
    hearings,
    totalPages: response.totalPages ?? 0,
    totalMatched: response.totalMatched ?? 0,
    displayedCount: response.displayedCount ?? hearings.length,
    inFlightCount: response.inFlightCount ?? 0
  };
}

/**
 * Adds the description of each hearing's business type code for the Business type column;
 * a code reference data does not know is shown as it is.
 */
export function withBusinessTypeDescriptions(
  hearings: BulkResultingHearing[],
  businessTypeDescriptions: Record<string, string>
): BulkResultingHearing[] {
  return hearings.map(hearing =>
    hearing.businessType
      ? {
          ...hearing,
          businessTypeDescription:
            businessTypeDescriptions[hearing.businessType] ?? hearing.businessType
        }
      : hearing
  );
}

/**
 * Groups hearings into table sections in the order given, without re-sorting. The
 * leading failed-to-share rows share one section; the other rows start a new section
 * whenever the courtroom changes.
 */
export function groupHearingsIntoSections(
  hearings: BulkResultingHearing[]
): BulkResultingCourtRoomSection[] {
  const sections: BulkResultingCourtRoomSection[] = [];

  hearings.forEach(hearing => {
    const current = sections[sections.length - 1];
    const sameSection =
      current &&
      current.failedToShare === hearing.failedToShare &&
      current.hearingDate === hearing.hearingDate &&
      (hearing.failedToShare || current.hearings[0].courtRoomId === hearing.courtRoomId);

    if (sameSection) {
      current.hearings.push(hearing);
      return;
    }

    sections.push({
      key: hearing.failedToShare
        ? `${hearing.hearingDate}|failed|${sections.length}`
        : `${hearing.hearingDate}|${hearing.courtRoomId}|${sections.length}`,
      hearingDate: hearing.hearingDate,
      courtRoomName: hearing.courtRoomName,
      failedToShare: hearing.failedToShare,
      hearings: [hearing]
    });
  });

  return sections;
}

/**
 * Puts hearings into the order the search screen shows them: failed-to-share first, then
 * by hearing date and courtroom. The sort is stable, so the order within a courtroom is
 * kept. Used where hearings arrive in another order, such as the order they were selected.
 */
export function sortForDisplay(hearings: BulkResultingHearing[]): BulkResultingHearing[] {
  const compareText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');
  return [...hearings].sort(
    (a, b) =>
      Number(b.failedToShare) - Number(a.failedToShare) ||
      compareText(a.hearingDate, b.hearingDate) ||
      (a.failedToShare
        ? 0
        : compareText(a.courtRoomName, b.courtRoomName) ||
          compareText(a.courtRoomId, b.courtRoomId))
  );
}

// "13/08/2024: Courtroom 1", or "13/08/2024: Failed to share" for the failed group
export function toSectionHeading(section: BulkResultingCourtRoomSection): string {
  const date = getCPPDate().format(section.hearingDate, 'DD/MM/YYYY');
  return `${date}: ${section.failedToShare ? 'Failed to share' : section.courtRoomName ?? '-'}`;
}

export function toHearingsById(
  hearings: BulkResultingHearing[]
): Record<string, BulkResultingHearing> {
  return hearings.reduce<Record<string, BulkResultingHearing>>((hearingsById, hearing) => {
    hearingsById[hearing.id] = hearing;
    return hearingsById;
  }, {});
}

/**
 * Adds or removes hearings from the selection. Hearings are added in the order given, and
 * only while the selection is under maxSelection; the rest are left unselected.
 */
export function updateHearingsSelection(
  selectedHearingIds: string[],
  hearingIds: string[],
  selected: boolean,
  maxSelection: number
): string[] {
  const updatedSelection = new Set(selectedHearingIds);

  if (!selected) {
    hearingIds.forEach(hearingId => updatedSelection.delete(hearingId));
    return Array.from(updatedSelection);
  }

  for (const hearingId of hearingIds) {
    if (updatedSelection.size >= maxSelection) {
      break;
    }
    updatedSelection.add(hearingId);
  }

  return Array.from(updatedSelection);
}

export function toProblem(body: unknown): BulkResultingProblem | null {
  if (body && typeof body === 'object') {
    return body as BulkResultingProblem;
  }
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? (parsed as BulkResultingProblem) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function toSearchError(error: unknown): BulkResultingSearchError {
  const httpError = error as Partial<HttpErrorResponse> | null;
  const status = typeof httpError?.status === 'number' ? httpError.status : 0;
  const code = toProblem(httpError?.error)?.code;
  return code ? { status, code } : { status };
}

export const SEARCH_ERROR_MESSAGES = {
  HEARING_DATE_OUT_OF_RANGE: 'Hearing date must be today or in the past',
  BUSINESS_TYPE_NOT_ALLOWED:
    'The business type selected cannot be used for bulk resulting. Select another business type',
  INVALID_FILTER: 'The search filters are not valid. Check the filters and try again',
  TOO_MANY_RESULTS:
    'Too many hearings match the selected filters. Narrow your search, for example by selecting a courtroom, session or business type',
  NOT_PERMITTED: 'You do not have permission to search hearings for bulk resulting',
  UNAVAILABLE: 'Sorry, there is a problem with the service. Try again later'
};

export function toSearchErrorMessage(error: BulkResultingSearchError | null): string | null {
  if (!error) {
    return null;
  }
  if (error.status === 400) {
    switch (error.code) {
      case 'HEARING_DATE_OUT_OF_RANGE':
        return SEARCH_ERROR_MESSAGES.HEARING_DATE_OUT_OF_RANGE;
      case 'BUSINESS_TYPE_NOT_ALLOWED':
        return SEARCH_ERROR_MESSAGES.BUSINESS_TYPE_NOT_ALLOWED;
      default:
        return SEARCH_ERROR_MESSAGES.INVALID_FILTER;
    }
  }
  if (error.status === 422) {
    return SEARCH_ERROR_MESSAGES.TOO_MANY_RESULTS;
  }
  if (error.status === 401 || error.status === 403) {
    return SEARCH_ERROR_MESSAGES.NOT_PERMITTED;
  }
  return SEARCH_ERROR_MESSAGES.UNAVAILABLE;
}
