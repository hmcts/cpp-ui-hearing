import { DraftResultPrompt } from '../../../results/results.interfaces';
import {
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementHearingGroup,
  BulkResultEnforcementResolvedResult
} from '../../model';
import {
  buildCheckResultInformationGroups,
  buildCheckResultInformationRows,
  groupHearingsIntoSections,
  toHearings
} from '../bulk-result-enforcement.helper';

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
      'hearing-amy',
      'hearing-bright'
    ]);
  });

  it('preserves the order the backend returned, without re-sorting the failed-to-share section', () => {
    // amy ("Carter") precedes bright ("Bright Logistics Ltd") in the input, which is NOT
    // alphabetical order — confirming no client-side sort is applied, per the backend now
    // being responsible for ordering.
    const sections = groupHearingsIntoSections(toHearings(groups));

    expect(sections[0].hearings.map(hearing => hearing.defendantName)).toEqual([
      'Amy Carter',
      'Bright Logistics Ltd'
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

describe('buildCheckResultInformationRows', () => {
  function buildOneOfResultPrompt(selectedLabel: string): DraftResultPrompt {
    return {
      type: 'ONEOF',
      promptId: 'id-defendantExcusedAttendanceAtNextHearing',
      promptRef: 'defendantExcusedAttendanceAtNextHearing',
      label: 'Defendant excused attendance at next hearing',
      value: {
        type: 'BOOLEAN',
        promptId: 'id-child',
        promptRef: 'defendantToAttend',
        label: selectedLabel,
        value: true
      }
    };
  }

  function buildChild(
    overrides: Partial<BulkResultEnforcementChildResultPrompts> = {}
  ): BulkResultEnforcementChildResultPrompts {
    return {
      shortCode: 'nhmc',
      label: "Next hearing in magistrates' court",
      path: ['nhmc'],
      resolvedResult: {
        orderedDate: '2026-12-14',
        originalText: 'nhmc',
        resultDefinitionId: 'id-nhmc',
        label: "Next hearing in magistrates' court",
        shortCode: 'nhmc',
        resultLevel: 'O',
        excludedFromResults: false,
        promptChoices: [],
        conditionalMandatory: false,
        unresolvedParts: [],
        resolvedResultPrompts: []
      },
      resolvedResultLabel: "Next hearing in magistrates' court",
      promptChoices: [],
      resultPrompts: [],
      enteredResultPrompts: [],
      resolveResultError: null,
      ...overrides
    };
  }

  function buildResult(
    overrides: Partial<BulkResultEnforcementResolvedResult> = {}
  ): BulkResultEnforcementResolvedResult {
    return {
      id: 'entry-1',
      shortCode: 'AECB',
      resolvedResult: null,
      resolvedResultLabel: 'Adjournment (bulk enforcement case)',
      promptChoices: [],
      resultPrompts: [],
      enteredResultPrompts: [],
      resolveResultError: null,
      childrenResolved: true,
      children: [],
      ...overrides
    };
  }

  it('returns no rows when there is no result', () => {
    expect(buildCheckResultInformationRows(undefined)).toEqual([]);
  });

  it('returns no rows when the result has not resolved to a label', () => {
    expect(buildCheckResultInformationRows(buildResult({ resolvedResultLabel: null }))).toEqual([]);
  });

  it('includes a Result row for the resolved result label', () => {
    const rows = buildCheckResultInformationRows(buildResult());

    expect(rows).toContainEqual({ label: 'Result', value: 'Adjournment (bulk enforcement case)' });
  });

  it('includes a Result details row for the selected ONEOF option', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        enteredResultPrompts: [buildOneOfResultPrompt('Defendant to attend the next hearing')]
      })
    );

    expect(rows).toContainEqual({
      label: 'Result details',
      value: 'Defendant to attend the next hearing'
    });
  });

  it('omits the Result details row when no ONEOF prompt has been entered', () => {
    const rows = buildCheckResultInformationRows(buildResult());

    expect(rows.find(row => row.label === 'Result details')).toBeUndefined();
  });

  it('includes a row for each of the result\'s own required fields (e.g. "Enforcement warrant with bail (dated)", which has no ONEOF and no mandatory child)', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        promptChoices: [
          {
            type: 'DATE',
            code: 'bailDate',
            promptRef: 'bailDate',
            label: 'Bail date',
            promptOrder: 100,
            required: true
          },
          {
            type: 'TXT',
            code: 'custodyEstablishment',
            promptRef: 'custodyEstablishment',
            label: 'Custody establishment',
            promptOrder: 200,
            required: true
          }
        ],
        enteredResultPrompts: [
          {
            type: 'DATE',
            promptId: 'id-bailDate',
            promptRef: 'bailDate',
            label: 'Bail date',
            value: '2026-11-25'
          },
          {
            type: 'TXT',
            promptId: 'id-custodyEstablishment',
            promptRef: 'custodyEstablishment',
            label: 'Custody establishment',
            value: 'HMP Example'
          }
        ]
      })
    );

    expect(rows).toContainEqual({ label: 'Bail date', value: '25 Nov 2026' });
    expect(rows).toContainEqual({ label: 'Custody establishment', value: 'HMP Example' });
  });

  it("omits optional prompt choices from the result's own required-field rows", () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        promptChoices: [
          {
            type: 'TXT',
            code: 'optionalNote',
            promptRef: 'optionalNote',
            label: 'Optional note',
            promptOrder: 100,
            required: false
          }
        ]
      })
    );

    expect(rows.find(row => row.label === 'Optional note')).toBeUndefined();
  });

  it('renders a blank value, rather than throwing, when an entered value has an unexpected shape for its type', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        promptChoices: [
          {
            type: 'NAMEADDRESS',
            code: 'hCHOUSE',
            promptRef: 'hCHOUSE',
            label: 'Courthouse',
            promptOrder: 100,
            required: true,
            addressType: 'Organisation',
            listLabel: 'Courthouse',
            children: []
          }
        ],
        enteredResultPrompts: [
          {
            type: 'NAMEADDRESS',
            promptId: 'id-hCHOUSE',
            promptRef: 'hCHOUSE',
            label: 'Courthouse',
            // Malformed: formatNameAddressValue expects an array of child
            // result prompts, not a plain object.
            value: { name: 'City of London Magistrates Court' }
          }
        ]
      })
    );

    expect(rows).toContainEqual({ label: 'Courthouse', value: '' });
  });

  it('includes a Next hearing row and a row per child prompt choice, using any entered value', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        children: [
          buildChild({
            promptChoices: [
              {
                type: 'DATE',
                code: 'HDATE',
                promptRef: 'HDATE',
                label: 'Date of hearing',
                promptOrder: 100,
                required: true
              }
            ],
            enteredResultPrompts: [
              {
                type: 'DATE',
                promptId: 'id-HDATE',
                promptRef: 'HDATE',
                label: 'Date of hearing',
                value: '2026-11-25'
              }
            ]
          })
        ]
      })
    );

    expect(rows).toContainEqual({
      label: 'Next hearing',
      value: "Next hearing in magistrates' court"
    });
    expect(rows).toContainEqual({ label: 'Date of hearing', value: '25 Nov 2026' });
  });

  it('renders a blank value for a child prompt choice that has not been entered', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({
        children: [
          buildChild({
            promptChoices: [
              {
                type: 'TIME',
                code: 'timeOfHearing',
                promptRef: 'timeOfHearing',
                label: 'Time of hearing',
                promptOrder: 200,
                required: true
              }
            ]
          })
        ]
      })
    );

    expect(rows).toContainEqual({ label: 'Time of hearing', value: '' });
  });

  it('omits Next hearing and child rows when no child has resolved', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({ children: [buildChild({ resolvedResult: null, resolvedResultLabel: null })] })
    );

    expect(rows.find(row => row.label === 'Next hearing')).toBeUndefined();
  });
});

describe('buildCheckResultInformationGroups', () => {
  function buildResult(
    overrides: Partial<BulkResultEnforcementResolvedResult> = {}
  ): BulkResultEnforcementResolvedResult {
    return {
      id: 'entry-1',
      shortCode: 'TEXT',
      resolvedResult: null,
      resolvedResultLabel: 'Text',
      promptChoices: [],
      resultPrompts: [],
      enteredResultPrompts: [],
      resolveResultError: null,
      childrenResolved: true,
      children: [],
      ...overrides
    };
  }

  it('returns no groups when there are no resolved results', () => {
    expect(buildCheckResultInformationGroups([buildResult({ resolvedResultLabel: null })])).toEqual(
      []
    );
  });

  it('returns one labelled group per resolved result', () => {
    const groups = buildCheckResultInformationGroups([
      buildResult({ id: 'entry-1', resolvedResultLabel: 'Text' }),
      buildResult({ id: 'entry-2', resolvedResultLabel: 'Text' })
    ]);

    expect(groups).toEqual([
      { label: 'Result 1 of 2', rows: [{ label: 'Result', value: 'Text' }] },
      { label: 'Result 2 of 2', rows: [{ label: 'Result', value: 'Text' }] }
    ]);
  });

  it('skips unresolved results when numbering the remaining groups', () => {
    const groups = buildCheckResultInformationGroups([
      buildResult({ id: 'entry-1', resolvedResultLabel: null }),
      buildResult({ id: 'entry-2', resolvedResultLabel: 'Text' })
    ]);

    expect(groups).toEqual([
      { label: 'Result 1 of 1', rows: [{ label: 'Result', value: 'Text' }] }
    ]);
  });
});
