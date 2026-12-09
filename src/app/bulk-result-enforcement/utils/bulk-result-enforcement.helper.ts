import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup,
  MAX_BULK_RESULT_ENFORCEMENT_SELECTION
} from '../model';

export function toHearings(
  groups: BulkResultEnforcementHearingGroup[]
): BulkResultEnforcementHearing[] {
  return groups.reduce<BulkResultEnforcementHearing[]>(
    (hearings, group) =>
      hearings.concat(
        group.hearings.map(hearing => ({
          id: hearing.hearingId,
          caseId: hearing.cases[0]?.caseId ?? '',
          hearingDate: group.hearingDate,
          courtRoomId: group.courtRoomId,
          courtRoomName: group.courtRoomName,
          hearingType: hearing.hearingType,
          businessType: hearing.businessType,
          defendantName: hearing.defendantName,
          dateOfBirth: hearing.dateOfBirth,
          accountNumber: hearing.accountNumber,
          urn: hearing.urn,
          offences: hearing.offenceTitles,
          failedToShare: hearing.failedToShare
        }))
      ),
    []
  );
}

export function groupHearingsIntoSections(
  hearings: BulkResultEnforcementHearing[]
): BulkResultEnforcementCourtRoomSection[] {
  const sectionsByKey = new Map<string, BulkResultEnforcementCourtRoomSection>();

  hearings.forEach(hearing => {
    const key = `${hearing.hearingDate}|${hearing.courtRoomId}`;
    const section = sectionsByKey.get(key);
    if (section) {
      section.hearings.push(hearing);
      return;
    }
    sectionsByKey.set(key, {
      key,
      hearingDate: hearing.hearingDate,
      courtRoomName: hearing.courtRoomName,
      judiciary: hearing.judiciary,
      hearings: [hearing]
    });
  });

  return Array.from(sectionsByKey.values());
}

export function toHearingsById(
  hearings: BulkResultEnforcementHearing[]
): Record<string, BulkResultEnforcementHearing> {
  return hearings.reduce<Record<string, BulkResultEnforcementHearing>>((hearingsById, hearing) => {
    hearingsById[hearing.id] = hearing;
    return hearingsById;
  }, {});
}

export function updateHearingsSelection(
  selectedHearingIds: string[],
  hearingIds: string[],
  selected: boolean
): string[] {
  const updatedSelection = new Set(selectedHearingIds);

  if (!selected) {
    hearingIds.forEach(hearingId => updatedSelection.delete(hearingId));
    return Array.from(updatedSelection);
  }

  for (const hearingId of hearingIds) {
    if (updatedSelection.size >= MAX_BULK_RESULT_ENFORCEMENT_SELECTION) {
      break;
    }
    updatedSelection.add(hearingId);
  }

  return Array.from(updatedSelection);
}
