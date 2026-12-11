import { BulkResultEnforcementHearingGroup } from '../../model';
import { groupHearingsIntoSections, toHearings } from '../bulk-result-enforcement.helper';

function buildGroup(
  courtRoomId: string,
  courtRoomName: string,
  hearing: {
    hearingId: string;
    defendantName: string;
    firstName?: string;
    lastName?: string;
    organisationName?: string;
    failedToShare: boolean;
  }
): BulkResultEnforcementHearingGroup {
  return {
    courtRoomId,
    courtRoomName,
    hearingDate: '2026-12-09',
    hearings: [
      {
        hearingId: hearing.hearingId,
        cases: [{ caseId: `case-${hearing.hearingId}` }],
        hearingType: 'Enforcement hearing',
        businessType: 'ENF',
        defendantName: hearing.defendantName,
        firstName: hearing.firstName,
        lastName: hearing.lastName,
        organisationName: hearing.organisationName,
        dateOfBirth: '1988-04-12',
        accountNumber: 'MET-998877',
        urn: '01ZD1234522',
        offenceTitles: ['Failing to provide information'],
        failedToShare: hearing.failedToShare
      }
    ]
  };
}

describe('groupHearingsIntoSections', () => {
  // Mirrors the sample getHearings response: failed-to-share hearings for two different
  // courtrooms arrive as separate API groups, interleaved with the normal courtroom groups.
  const groups: BulkResultEnforcementHearingGroup[] = [
    buildGroup('room-1', 'Courtroom 01', {
      hearingId: 'hearing-amy',
      defendantName: 'Amy Carter',
      firstName: 'Amy',
      lastName: 'Carter',
      failedToShare: true
    }),
    buildGroup('room-2', 'Courtroom 02', {
      hearingId: 'hearing-bright',
      defendantName: 'Bright Logistics Ltd',
      organisationName: 'Bright Logistics Ltd',
      failedToShare: true
    }),
    buildGroup('room-1', 'Courtroom 01', {
      hearingId: 'hearing-david',
      defendantName: 'David Osei',
      firstName: 'David',
      lastName: 'Osei',
      failedToShare: false
    }),
    buildGroup('room-2', 'Courtroom 02', {
      hearingId: 'hearing-zoe',
      defendantName: 'Zoe Patel',
      firstName: 'Zoe',
      lastName: 'Patel',
      failedToShare: false
    })
  ];

  it('merges failed-to-share hearings from different courtrooms into a single section, shown first', () => {
    const sections = groupHearingsIntoSections(toHearings(groups));

    expect(sections).toHaveLength(3);
    expect(sections[0]).toMatchObject({
      key: '2026-12-09|failed',
      hearingDate: '2026-12-09',
      courtRoomName: '',
      failedToShare: true
    });
    expect(sections[0].hearings.map(hearing => hearing.id)).toEqual([
      'hearing-bright',
      'hearing-amy'
    ]);
  });

  it('sorts the failed-to-share section by business name/surname, case-insensitively', () => {
    const sections = groupHearingsIntoSections(toHearings(groups));

    expect(sections[0].hearings.map(hearing => hearing.defendantName)).toEqual([
      'Bright Logistics Ltd',
      'Amy Carter'
    ]);
  });

  it('keeps normal hearings grouped per courtroom, unaffected by the failed section', () => {
    const sections = groupHearingsIntoSections(toHearings(groups));
    const normalSections = sections.filter(section => !section.failedToShare);

    expect(normalSections).toEqual([
      expect.objectContaining({
        key: '2026-12-09|room-1',
        courtRoomName: 'Courtroom 01',
        failedToShare: false,
        hearings: expect.arrayContaining([expect.objectContaining({ id: 'hearing-david' })])
      }),
      expect.objectContaining({
        key: '2026-12-09|room-2',
        courtRoomName: 'Courtroom 02',
        failedToShare: false,
        hearings: expect.arrayContaining([expect.objectContaining({ id: 'hearing-zoe' })])
      })
    ]);
  });

  it('returns no failed section when nothing has failed to share', () => {
    const normalOnlyGroups = groups.filter(group => !group.hearings[0].failedToShare);

    const sections = groupHearingsIntoSections(toHearings(normalOnlyGroups));

    expect(sections.every(section => !section.failedToShare)).toBe(true);
  });
});

describe('toHearings', () => {
  it('maps firstName, lastName and organisationName through from the API hearing', () => {
    const [hearing] = toHearings([
      buildGroup('room-1', 'Courtroom 01', {
        hearingId: 'hearing-amy',
        defendantName: 'Amy Carter',
        firstName: 'Amy',
        lastName: 'Carter',
        failedToShare: true
      })
    ]);

    expect(hearing.firstName).toBe('Amy');
    expect(hearing.lastName).toBe('Carter');
    expect(hearing.organisationName).toBeUndefined();
  });
});
