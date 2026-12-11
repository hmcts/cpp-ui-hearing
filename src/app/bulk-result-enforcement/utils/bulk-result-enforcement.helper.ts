import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup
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
          firstName: hearing.firstName,
          lastName: hearing.lastName,
          organisationName: hearing.organisationName,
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

function compareByDefendantSurnameOrBusinessName(
  a: BulkResultEnforcementHearing,
  b: BulkResultEnforcementHearing
): number {
  const aSortKey = a.organisationName ?? a.lastName ?? '';
  const bSortKey = b.organisationName ?? b.lastName ?? '';
  return aSortKey.localeCompare(bSortKey, undefined, { sensitivity: 'base' });
}

export function groupHearingsIntoSections(
  hearings: BulkResultEnforcementHearing[]
): BulkResultEnforcementCourtRoomSection[] {
  const failedHearings = hearings.filter(hearing => hearing.failedToShare);
  const normalHearings = hearings.filter(hearing => !hearing.failedToShare);

  const sectionsByKey = new Map<string, BulkResultEnforcementCourtRoomSection>();

  normalHearings.forEach(hearing => {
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
      failedToShare: false,
      hearings: [hearing]
    });
  });

  const sections = Array.from(sectionsByKey.values());

  if (failedHearings.length === 0) {
    return sections;
  }

  // Failed-to-share hearings can arrive as separate API groups per courtroom; they're
  // merged into a single section here (no courtroom), sorted by surname/business name,
  // and always shown first, per CRA-399.
  const failedSection: BulkResultEnforcementCourtRoomSection = {
    key: `${failedHearings[0].hearingDate}|failed`,
    hearingDate: failedHearings[0].hearingDate,
    courtRoomName: '',
    failedToShare: true,
    hearings: [...failedHearings].sort(compareByDefendantSurnameOrBusinessName)
  };

  return [failedSection, ...sections];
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
