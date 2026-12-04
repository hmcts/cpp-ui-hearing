import {
  BulkResultingCourtRoomSection,
  BulkResultingHearing,
  MAX_BULK_RESULTING_SELECTION
} from '../model';

export function groupHearingsIntoSections(
  hearings: BulkResultingHearing[]
): BulkResultingCourtRoomSection[] {
  const sectionsByKey = new Map<string, BulkResultingCourtRoomSection>();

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
  hearings: BulkResultingHearing[]
): Record<string, BulkResultingHearing> {
  return hearings.reduce<Record<string, BulkResultingHearing>>((hearingsById, hearing) => {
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
    if (updatedSelection.size >= MAX_BULK_RESULTING_SELECTION) {
      break;
    }
    updatedSelection.add(hearingId);
  }

  return Array.from(updatedSelection);
}
