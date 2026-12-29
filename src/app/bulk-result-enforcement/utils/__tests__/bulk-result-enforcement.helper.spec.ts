import { AttendanceTypeEnum } from '../../../core';
import { createDraftResultPromptsFromValueMap } from '../../../results/core/helpers';
import { getParsedResultDefinitionByShortCode } from '../../../results/core/testing/resources/parsed-result-definitions';
import {
  DraftResultPrompt,
  PromptChoice,
  ResolvedParsedResult
} from '../../../results/results.interfaces';
import {
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementHearingGroup,
  BulkResultEnforcementResolvedResult,
  TemplateResultLine
} from '../../model';
import {
  buildBatchSubmission,
  buildCheckResultInformationGroups,
  buildCheckResultInformationRows,
  groupHearingsIntoSections,
  isResultReadyToContinue,
  mapBatchSubmissionErrorToMessage,
  MissingResultCategoryError,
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

  it('shows the allocated courtroom on a top-level NHMC but excludes populated hidden prompts', () => {
    const nhmc = getParsedResultDefinitionByShortCode('NHMC');
    const promptChoices: PromptChoice[] = [
      ...nhmc.promptChoices,
      {
        type: 'HIDDEN',
        code: 'internal',
        promptRef: 'internal',
        label: 'Internal field',
        promptOrder: 1000,
        required: false
      }
    ];
    const enteredResultPrompts = createDraftResultPromptsFromValueMap(promptChoices, {
      HCROOM: 'Courtroom 02',
      internal: 'Internal value'
    });

    const rows = buildCheckResultInformationRows(
      buildResult({
        shortCode: nhmc.shortCode,
        resolvedResultLabel: nhmc.label,
        promptChoices,
        enteredResultPrompts
      })
    );

    expect(rows).toContainEqual({ label: 'Courtroom', value: 'Courtroom 02' });
    expect(rows.some(row => row.label === 'Internal field')).toBe(false);
    expect(rows.some(row => row.label === 'Booking reference')).toBe(false);
  });

  it('omits whitespace-only strings and empty arrays from optional hearing rows', () => {
    const nhmc = getParsedResultDefinitionByShortCode('NHMC');
    const promptChoices = nhmc.promptChoices
      .filter(choice => choice.type === 'HCROOM' || choice.type === 'NAMEADDRESS')
      .map(choice => ({ ...choice, required: false }));
    const child = buildChild({
      promptChoices,
      enteredResultPrompts: promptChoices.map(
        ({ type, code, promptRef, label }): DraftResultPrompt => ({
          type,
          promptId: code,
          promptRef,
          label,
          value: type === 'HCROOM' ? '   ' : []
        })
      )
    });

    const rows = buildCheckResultInformationRows(buildResult({ children: [child] }));

    expect(rows.map(row => row.label)).toEqual(['Result', 'Next hearing']);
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

  it('shows the optional courtroom allocated to the AECB next hearing', () => {
    const courtroom = { type: 'HCROOM', promptRef: 'HCROOM', label: 'Courtroom' } as const;
    const child = buildChild({
      promptChoices: [{ ...courtroom, code: 'room', promptOrder: 400, required: false }],
      enteredResultPrompts: [{ ...courtroom, promptId: 'room', value: 'Courtroom 01' }]
    });

    const rows = buildCheckResultInformationRows(buildResult({ children: [child] }));

    expect(rows).toContainEqual({ label: 'Courtroom', value: 'Courtroom 01' });
  });

  it('keeps a blank required child row but omits an unallocated optional courtroom', () => {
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
              },
              {
                type: 'HCROOM',
                code: 'room',
                promptRef: 'HCROOM',
                label: 'Courtroom',
                promptOrder: 400,
                required: false
              }
            ]
          })
        ]
      })
    );

    expect(rows).toContainEqual({ label: 'Time of hearing', value: '' });
    expect(rows.some(row => row.label === 'Courtroom')).toBe(false);
  });

  it('omits Next hearing and child rows when no child has resolved', () => {
    const rows = buildCheckResultInformationRows(
      buildResult({ children: [buildChild({ resolvedResult: null, resolvedResultLabel: null })] })
    );

    expect(rows.find(row => row.label === 'Next hearing')).toBeUndefined();
  });
});

describe('isResultReadyToContinue', () => {
  function buildEnteredPrompt(): DraftResultPrompt {
    return {
      type: 'DATE',
      promptId: 'id-HDATE',
      promptRef: 'HDATE',
      label: 'Date of hearing',
      value: '2027-01-12'
    };
  }

  function buildChild(
    overrides: Partial<BulkResultEnforcementChildResultPrompts> = {}
  ): BulkResultEnforcementChildResultPrompts {
    return {
      shortCode: 'nhmc',
      label: "Next hearing in magistrates' court",
      path: ['nhmc'],
      resolvedResult: null,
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

  it('is false when a result has not resolved to a label yet', () => {
    expect(isResultReadyToContinue(buildResult({ resolvedResultLabel: null }))).toBe(false);
  });

  it('is true even when an NHMC child has no hearing allocated - that is surfaced as a Continue-time validation error, not a readiness gate', () => {
    const result = buildResult({ children: [buildChild({ enteredResultPrompts: [] })] });

    expect(isResultReadyToContinue(result)).toBe(true);
  });

  it('is true once the NHMC child has a hearing allocated', () => {
    const result = buildResult({
      children: [buildChild({ enteredResultPrompts: [buildEnteredPrompt()] })]
    });

    expect(isResultReadyToContinue(result)).toBe(true);
  });

  it('is unaffected by enteredResultPrompts for a non-NHMC child', () => {
    const result = buildResult({
      children: [buildChild({ shortCode: 'child', path: ['child'], enteredResultPrompts: [] })]
    });

    expect(isResultReadyToContinue(result)).toBe(true);
  });

  it('is true even for a top-level NHMC result with no hearing allocated', () => {
    const result = buildResult({ shortCode: 'NHMC', enteredResultPrompts: [] });

    expect(isResultReadyToContinue(result)).toBe(true);
  });

  it('is true for a top-level NHMC result once a hearing is allocated', () => {
    const result = buildResult({ shortCode: 'NHMC', enteredResultPrompts: [buildEnteredPrompt()] });

    expect(isResultReadyToContinue(result)).toBe(true);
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

describe('buildBatchSubmission', () => {
  // Definition values as the bulk resulting service's parity fixtures
  // (src/test/resources/parity/*.json) capture them from reference data.
  const TEXT_ID = '98138ec8-5dd3-11e8-9c2d-fa7ae01bbebc';
  const BWTU_ID = 'c39dc548-69ef-453b-9770-22959cdc27b1';
  const BWTD_ID = '6069e7b4-4fb1-4109-ad82-fc62bcd7d329';

  function buildResolvedResult(
    overrides: Partial<ResolvedParsedResult> & Record<string, unknown> = {}
  ): ResolvedParsedResult {
    return {
      orderedDate: '2026-12-14',
      originalText: 'text',
      resultDefinitionId: TEXT_ID,
      label: 'Text',
      shortCode: 'text',
      resultLevel: 'O',
      category: 'A',
      nonStandaloneAncillaryResult: true,
      excludedFromResults: false,
      promptChoices: [],
      conditionalMandatory: false,
      unresolvedParts: [],
      resolvedResultPrompts: [],
      ...overrides
    } as ResolvedParsedResult;
  }

  const bwtuResult = (): ResolvedParsedResult =>
    buildResolvedResult({
      originalText: 'bwtu',
      resultDefinitionId: BWTU_ID,
      label: 'Enforcement warrant with bail (undated)',
      shortCode: 'bwtu',
      category: 'F',
      nonStandaloneAncillaryResult: false
    });

  function buildPrompt(
    promptId: string,
    promptRef: string,
    label: string,
    value: unknown,
    type: DraftResultPrompt['type'] = 'TXT'
  ): DraftResultPrompt {
    return { type, promptId, promptRef, label, value } as DraftResultPrompt;
  }

  function buildResultEntry(
    overrides: Partial<BulkResultEnforcementResolvedResult> = {}
  ): BulkResultEnforcementResolvedResult {
    return {
      id: 'entry-1',
      shortCode: 'TEXT',
      resolvedResult: buildResolvedResult(),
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

  function buildChildEntry(
    overrides: Partial<BulkResultEnforcementChildResultPrompts> = {}
  ): BulkResultEnforcementChildResultPrompts {
    // A child's short code comes from its parent's parsed childResultDefinitions,
    // which reference data returns in lower case. LineFieldCheck compares it
    // exactly, so a real child line would be refused today: a known limitation
    // while AECB, the only bulk result with a mandatory child, is refused as
    // AECB_NOT_SUPPORTED.
    return {
      shortCode: 'bwtd',
      label: 'Enforcement warrant with bail (dated)',
      path: ['bwtd'],
      resolvedResult: buildResolvedResult({
        originalText: 'bwtd',
        resultDefinitionId: BWTD_ID,
        label: 'Enforcement warrant with bail (dated)',
        shortCode: 'bwtd',
        category: 'I',
        nonStandaloneAncillaryResult: false
      }),
      resolvedResultLabel: 'Enforcement warrant with bail (dated)',
      promptChoices: [],
      resultPrompts: [],
      enteredResultPrompts: [],
      resolveResultError: null,
      ...overrides
    };
  }

  const baseParams = {
    selectedHearingIds: ['hearing-1', 'hearing-2'],
    courtCentreId: 'court-centre-1',
    hearingDate: '2026-12-14',
    attendanceType: AttendanceTypeEnum.NOT_PRESENT
  };

  const build = (...resolvedResultEntries: BulkResultEnforcementResolvedResult[]) =>
    buildBatchSubmission({ ...baseParams, resolvedResultEntries });

  it('carries the hearings, court centre, hearing date and attendance type straight through', () => {
    const submission = build();

    expect(submission.courtCentreId).toBe('court-centre-1');
    expect(submission.hearingDate).toBe('2026-12-14');
    expect(submission.hearingIds).toEqual(['hearing-1', 'hearing-2']);
    expect(submission.attendanceType).toBe(AttendanceTypeEnum.NOT_PRESENT);
    expect(submission.bulkId).toEqual(expect.any(String));
    expect(submission.bulkId.length).toBeGreaterThan(0);
  });

  it('builds the TEXT line the service expects, with nonStandaloneAncillaryResult true from the parse', () => {
    const submission = build(
      buildResultEntry({
        enteredResultPrompts: [
          buildPrompt(
            'b4ac2e46-5dd3-11e8-9c2d-fa7ae01bbebc',
            'text',
            'Text',
            'Defendant agreed payment plan'
          )
        ]
      })
    );

    expect(submission.template).toEqual([
      {
        lineId: expect.any(String),
        resultDefinitionId: TEXT_ID,
        shortCode: 'TEXT',
        resultLabel: 'Text',
        level: 'OFFENCE',
        category: 'A',
        nonStandaloneAncillaryResult: true,
        prompts: [
          {
            id: 'b4ac2e46-5dd3-11e8-9c2d-fa7ae01bbebc',
            promptRef: 'text',
            label: 'Text',
            value: 'Defendant agreed payment plan'
          }
        ]
      }
    ]);
  });

  it('sends the trimmed TXT values checked by the form, preserving internal whitespace', () => {
    const note = 'x'.repeat(28);
    const submission = build(
      buildResultEntry({
        shortCode: 'ACNOTE',
        enteredResultPrompts: [
          buildPrompt('1', 'accountNoteLine1', 'Account note line1', note + ' '),
          buildPrompt('2', 'accountNoteLine2', 'Account note line 2', '  ' + note)
        ]
      }),
      buildResultEntry({
        shortCode: 'BWTU',
        resolvedResult: bwtuResult(),
        enteredResultPrompts: [
          {
            ...buildPrompt('3', 'reasons', 'Reasons', '  First\nSecond  '),
            welshValue: '  Test  '
          },
          buildPrompt('4', 'choice', 'Choice', ' Exact label ', 'FIXL')
        ]
      })
    );

    expect(submission.template[0].prompts.map(prompt => prompt.value)).toEqual([note, note]);
    expect(submission.template[1].prompts[0]).toMatchObject({
      value: 'First\nSecond',
      welshValue: 'Test'
    });
    expect(submission.template[1].prompts[1].value).toBe(' Exact label ');
  });

  it('leaves out text that is blank once trimmed, including address lines', () => {
    const submission = build(
      buildResultEntry({
        enteredResultPrompts: [
          buildPrompt('1', 'note', 'Note', '   '),
          {
            ...buildPrompt('2', 'hCHOUSE', 'Courthouse', '', 'NAMEADDRESS'),
            value: [
              buildPrompt('2', 'hCHOUSEAddress1', 'Address line 1', '1 High Street'),
              buildPrompt('2', 'hCHOUSEAddress2', 'Address line 2', '   ')
            ]
          }
        ]
      })
    );

    expect(submission.template[0].prompts.map(({ promptRef }) => promptRef)).toEqual([
      'hCHOUSEAddress1'
    ]);
  });

  it('builds the BWTU line the service expects: category F, flattened courthouse address, fixed list value', () => {
    const courthouseId = '66868c04-72c4-46d9-a4fc-860a82107475';
    const submission = build(
      buildResultEntry({
        shortCode: 'BWTU',
        resolvedResult: bwtuResult(),
        resolvedResultLabel: 'Enforcement warrant with bail (undated)',
        enteredResultPrompts: [
          buildPrompt(
            '1cb45bf1-1560-4f7c-92b3-8463badea6b3',
            'bailDirectionWhenTheDefendantShallBeBailedToAppearAtCourt',
            'Bail direction - when the defendant shall be bailed to appear at court',
            'Next available enforcement court at Synthetic Town'
          ),
          buildPrompt(
            courthouseId,
            'hCHOUSE',
            'Courthouse',
            [
              buildPrompt(
                courthouseId,
                'hCHOUSEOrganisationName',
                'Courthouse organisation name',
                "Synthetic Magistrates' Court"
              ),
              buildPrompt(
                courthouseId,
                'hCHOUSEAddress1',
                'Courthouse address line 1',
                '1 Synthetic Street'
              ),
              buildPrompt(courthouseId, 'hCHOUSEAddress2', 'Courthouse address line 2', 'London'),
              buildPrompt(courthouseId, 'hCHOUSEPostCode', 'Courthouse post code', 'ZZ99 9ZZ'),
              buildPrompt(
                courthouseId,
                'hCHOUSEEmailAddress1',
                'Courthouse email address 1',
                'court@example.invalid'
              ),
              buildPrompt(
                courthouseId,
                'hCHOUSEEmailAddress2',
                'Courthouse email address 2',
                'enforcer@example.invalid'
              )
            ],
            'NAMEADDRESS'
          ),
          buildPrompt(
            '08943860-6bc3-4a15-8774-21a76d58fc97',
            'enforcerCode',
            'Enforcer code',
            'Bail Warrant – Undated',
            'FIXL'
          )
        ]
      })
    );

    expect(submission.template).toEqual([
      {
        lineId: expect.any(String),
        resultDefinitionId: BWTU_ID,
        shortCode: 'BWTU',
        resultLabel: 'Enforcement warrant with bail (undated)',
        level: 'OFFENCE',
        category: 'F',
        nonStandaloneAncillaryResult: false,
        prompts: [
          {
            id: '1cb45bf1-1560-4f7c-92b3-8463badea6b3',
            promptRef: 'bailDirectionWhenTheDefendantShallBeBailedToAppearAtCourt',
            label: 'Bail direction - when the defendant shall be bailed to appear at court',
            value: 'Next available enforcement court at Synthetic Town'
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEOrganisationName',
            label: 'Courthouse organisation name',
            value: "Synthetic Magistrates' Court"
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEAddress1',
            label: 'Courthouse address line 1',
            value: '1 Synthetic Street'
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEAddress2',
            label: 'Courthouse address line 2',
            value: 'London'
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEPostCode',
            label: 'Courthouse post code',
            value: 'ZZ99 9ZZ'
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEEmailAddress1',
            label: 'Courthouse email address 1',
            value: 'court@example.invalid'
          },
          {
            id: courthouseId,
            promptRef: 'hCHOUSEEmailAddress2',
            label: 'Courthouse email address 2',
            value: 'enforcer@example.invalid'
          },
          {
            id: '08943860-6bc3-4a15-8774-21a76d58fc97',
            promptRef: 'enforcerCode',
            label: 'Enforcer code',
            value: 'Bail Warrant – Undated'
          }
        ]
      }
    ]);
  });

  it('sends the selected short code, not the lower-case one the parse returns', () => {
    expect(build(buildResultEntry()).template[0].shortCode).toBe('TEXT');
  });

  it('maps resultLevel C/D/O to CASE/DEFENDANT/OFFENCE', () => {
    const levels = (['C', 'D', 'O'] as const).map(
      resultLevel =>
        build(buildResultEntry({ resolvedResult: buildResolvedResult({ resultLevel }) }))
          .template[0].level
    );

    expect(levels).toEqual(['CASE', 'DEFENDANT', 'OFFENCE']);
  });

  it('keeps nonStandaloneAncillaryResult when the parse says false', () => {
    const [line] = build(
      buildResultEntry({ shortCode: 'BWTU', resolvedResult: bwtuResult() })
    ).template;

    expect(line).toHaveProperty('nonStandaloneAncillaryResult', false);
  });

  it('leaves nonStandaloneAncillaryResult out when the parse has none or null', () => {
    [undefined, null].forEach(nonStandaloneAncillaryResult => {
      const [line] = build(
        buildResultEntry({ resolvedResult: buildResolvedResult({ nonStandaloneAncillaryResult }) })
      ).template;

      expect(line).not.toHaveProperty('nonStandaloneAncillaryResult');
    });
  });

  it('copies autoPopulateBooleanResult when the parse has one, and leaves it out when absent, null or blank', () => {
    const autoPopulateId = 'a1b2c3d4-0000-4000-8000-000000000001';
    const [withValue] = build(
      buildResultEntry({
        resolvedResult: buildResolvedResult({ autoPopulateBooleanResult: autoPopulateId })
      })
    ).template;
    expect(withValue.autoPopulateBooleanResult).toBe(autoPopulateId);

    [undefined, null, '', '   '].forEach(autoPopulateBooleanResult => {
      const [line] = build(
        buildResultEntry({
          resolvedResult: buildResolvedResult({
            autoPopulateBooleanResult: autoPopulateBooleanResult as string
          })
        })
      ).template;

      expect(line).not.toHaveProperty('autoPopulateBooleanResult');
    });
  });

  it("builds a child line from the child's own parse, referenced via the parent's childLineIds", () => {
    const autoPopulateId = 'a1b2c3d4-0000-4000-8000-000000000002';
    const child = buildChildEntry({
      resolvedResult: buildResolvedResult({
        originalText: 'bwtd',
        resultDefinitionId: BWTD_ID,
        label: 'Enforcement warrant with bail (dated)',
        shortCode: 'bwtd',
        category: 'I',
        nonStandaloneAncillaryResult: false,
        autoPopulateBooleanResult: autoPopulateId
      })
    });

    const submission = build(buildResultEntry({ children: [child] }));

    // Parent (TEXT: A, true) and child (BWTD: I, false, autoPopulate) differ in
    // every definition field, so neither can be copied from the other.
    expect(submission.template).toEqual([
      {
        lineId: expect.any(String),
        childLineIds: [submission.template[1].lineId],
        resultDefinitionId: TEXT_ID,
        shortCode: 'TEXT',
        resultLabel: 'Text',
        level: 'OFFENCE',
        category: 'A',
        nonStandaloneAncillaryResult: true,
        prompts: []
      },
      {
        lineId: expect.any(String),
        resultDefinitionId: BWTD_ID,
        shortCode: 'bwtd',
        resultLabel: 'Enforcement warrant with bail (dated)',
        level: 'OFFENCE',
        category: 'I',
        nonStandaloneAncillaryResult: false,
        autoPopulateBooleanResult: autoPopulateId,
        prompts: []
      }
    ]);
  });

  it('keeps each parent followed by its own resolved children, skipping unresolved ones', () => {
    const childNamed = (shortCode: string) =>
      buildChildEntry({
        shortCode,
        resolvedResult: buildResolvedResult({ resultDefinitionId: `id-${shortCode}`, shortCode })
      });

    const submission = build(
      buildResultEntry({
        id: 'entry-1',
        shortCode: 'TEXT',
        children: [
          childNamed('c1'),
          buildChildEntry({ resolvedResult: null, resolvedResultLabel: null }),
          childNamed('c2')
        ]
      }),
      buildResultEntry({
        id: 'entry-2',
        shortCode: 'BWTU',
        resolvedResult: bwtuResult(),
        resolvedResultLabel: 'Enforcement warrant with bail (undated)',
        children: [childNamed('c3')]
      })
    );

    const [text, c1, c2, bwtu, c3] = submission.template;
    expect(submission.template.map(line => line.shortCode)).toEqual([
      'TEXT',
      'c1',
      'c2',
      'BWTU',
      'c3'
    ]);
    expect(text.childLineIds).toEqual([c1.lineId, c2.lineId]);
    expect(bwtu.childLineIds).toEqual([c3.lineId]);
    expect(c1.childLineIds).toBeUndefined();
  });

  it('excludes unresolved children from the template and from childLineIds', () => {
    const submission = build(
      buildResultEntry({
        children: [buildChildEntry({ resolvedResult: null, resolvedResultLabel: null })]
      })
    );

    expect(submission.template).toHaveLength(1);
    expect(submission.template[0].childLineIds).toBeUndefined();
  });

  it('excludes entries that have not resolved to a result', () => {
    const submission = build(
      buildResultEntry({ resolvedResult: null, resolvedResultLabel: null, shortCode: null })
    );

    expect(submission.template).toEqual([]);
  });

  describe('when a result has no category', () => {
    const buildExpectingError = (
      ...entries: BulkResultEnforcementResolvedResult[]
    ): MissingResultCategoryError => {
      try {
        build(...entries);
      } catch (error) {
        return error as MissingResultCategoryError;
      }
      throw new Error('expected buildBatchSubmission to throw');
    };

    it('throws MissingResultCategoryError naming the result instead of sending it', () => {
      const error = buildExpectingError(
        buildResultEntry({ resolvedResult: buildResolvedResult({ category: undefined }) })
      );

      expect(error).toBeInstanceOf(MissingResultCategoryError);
      expect(error.shortCodes).toEqual(['TEXT']);
    });

    it('treats an empty, null, padded or unknown category as missing', () => {
      ['', '  ', null, ' A', 'X'].forEach(category => {
        const error = buildExpectingError(
          buildResultEntry({
            resolvedResult: buildResolvedResult({
              category: category as ResolvedParsedResult['category']
            })
          })
        );

        expect(error.shortCodes).toEqual(['TEXT']);
      });
    });

    it('names a child that has no category, even when its parent has one', () => {
      const error = buildExpectingError(
        buildResultEntry({
          shortCode: 'BWTU',
          resolvedResult: bwtuResult(),
          children: [
            buildChildEntry({
              resolvedResult: buildResolvedResult({ shortCode: 'bwtd', category: undefined })
            })
          ]
        })
      );

      expect(error.shortCodes).toEqual(['BWTD']);
    });

    it('names every result without one, once each, in order', () => {
      const noCategory = buildResolvedResult({ category: undefined });
      const error = buildExpectingError(
        buildResultEntry({ id: 'entry-1', shortCode: 'TEXT', resolvedResult: noCategory }),
        buildResultEntry({ id: 'entry-2', shortCode: 'BWTU', resolvedResult: bwtuResult() }),
        buildResultEntry({ id: 'entry-3', shortCode: 'WDN', resolvedResult: noCategory }),
        buildResultEntry({ id: 'entry-4', shortCode: 'TEXT', resolvedResult: noCategory })
      );

      expect(error.shortCodes).toEqual(['TEXT', 'WDN']);
    });

    it('ignores an empty result row and an unresolved child', () => {
      expect(() =>
        build(
          buildResultEntry({
            children: [buildChildEntry({ resolvedResult: null, resolvedResultLabel: null })]
          }),
          buildResultEntry({
            id: 'entry-2',
            shortCode: null,
            resolvedResult: null,
            resolvedResultLabel: null
          })
        )
      ).not.toThrow();
    });
  });
});

describe('mapBatchSubmissionErrorToMessage', () => {
  it('keeps the generic template error when a prompt cannot be identified', () => {
    const error = {
      code: 'TEMPLATE_INVALID',
      templateProblems: [{ check: 'PROMPT_VALUE', lineIndex: 1, field: 'prompts[2].value' }]
    };
    expect(mapBatchSubmissionErrorToMessage({ error })).toContain(
      'The selected result cannot be applied'
    );
  });

  it('maps a known code to its specific message', () => {
    expect(mapBatchSubmissionErrorToMessage({ error: { code: 'BATCH_SIZE_EXCEEDED' } })).toBe(
      'Too many cases selected. Reduce your selection and try again.'
    );
    expect(mapBatchSubmissionErrorToMessage({ error: { code: 'AECB_NOT_SUPPORTED' } })).toContain(
      'Adjournment (bulk enforcement case)'
    );
    expect(mapBatchSubmissionErrorToMessage({ error: { code: 'NO_HEARINGS_TAKEN' } })).toBe(
      'All selected cases are already being processed in another batch.'
    );
  });

  it('names the rejected prompt with its short code in upper case', () => {
    const error = {
      code: 'TEMPLATE_INVALID',
      templateProblems: [{ check: 'PROMPT_VALUE', lineIndex: 0, field: 'prompts[0].value' }]
    };
    const template = [
      { shortCode: 'nhmc', prompts: [{ id: '1', promptRef: 'note', label: 'Note', value: 'x' }] }
    ] as TemplateResultLine[];
    expect(mapBatchSubmissionErrorToMessage({ error }, template)).toBe(
      'Check the value entered for Note (NHMC) and try again.'
    );
  });

  it('falls back to a generic message for an empty code', () => {
    expect(mapBatchSubmissionErrorToMessage({ error: { code: '' } })).toBe(
      'Something went wrong submitting your results. Please try again.'
    );
  });

  it('maps a known code when the body is a JSON string, as CppHttp delivers it', () => {
    const error = JSON.stringify({ code: 'NO_HEARINGS_TAKEN' });
    expect(mapBatchSubmissionErrorToMessage({ error })).toBe(
      'All selected cases are already being processed in another batch.'
    );
  });

  it.each(['<html>Bad Gateway</html>', '{"code":', '', 'null', '"TEMPLATE_INVALID"', '42', '[]'])(
    'falls back to a generic message for the unusable body %p',
    error => {
      expect(mapBatchSubmissionErrorToMessage({ error })).toBe(
        'Something went wrong submitting your results. Please try again.'
      );
    }
  );

  it('names a result whose category is missing', () => {
    expect(mapBatchSubmissionErrorToMessage(new MissingResultCategoryError(['TEXT']))).toBe(
      'TEXT cannot be shared in bulk because its result category is missing from reference data. Remove the result or contact support.'
    );
  });

  it('names several results whose categories are missing', () => {
    expect(mapBatchSubmissionErrorToMessage(new MissingResultCategoryError(['TEXT', 'WDN']))).toBe(
      'TEXT, WDN cannot be shared in bulk because their result categories are missing from reference data. Remove these results or contact support.'
    );
  });

  it('falls back to a generic message for an unrecognised code', () => {
    expect(mapBatchSubmissionErrorToMessage({ error: { code: 'SOMETHING_NEW' } })).toBe(
      'Something went wrong submitting your results. Please try again.'
    );
  });

  it('falls back to a generic message when there is no error body at all', () => {
    expect(mapBatchSubmissionErrorToMessage(new Error('network error'))).toBe(
      'Something went wrong submitting your results. Please try again.'
    );
    expect(mapBatchSubmissionErrorToMessage(undefined)).toBe(
      'Something went wrong submitting your results. Please try again.'
    );
  });
});
