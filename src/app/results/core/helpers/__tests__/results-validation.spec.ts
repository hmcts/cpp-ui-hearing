import { Defendant } from '../../../../core/model/defendant';
import { HearingDetail } from '../../../../core/model/hearing-detail';
import { HearingPersonDetails } from '../../../../core/model/hearing-person-details';
import { Offence } from '../../../../core/model/offence';
import { ProsecutionCaseDetails } from '../../../../core/model/shared/prosecution-case-details';
import {
  DraftResult,
  DraftResultRelation,
  ExtendedResolvedDraftResultLine,
  ResolvedDraftResultLine
} from '../../../results.interfaces';
import {
  ResultsLineValidation,
  ValidationIssueSeverityEnum
} from '../../../results-validation.interfaces';
import {
  buildResultsValidationRequest,
  buildShareValidationErrorSummary
} from '../results-validation';

describe('buildResultsValidationRequest', () => {
  const createMinimalHearing = (overrides: Partial<HearingDetail> = {}): HearingDetail =>
    ({
      id: 'hearingId1',
      jurisdictionType: 'MAGISTRATES',
      prosecutionCases: [],
      ...overrides
    } as HearingDetail);

  const createDefendant = (overrides: Partial<Defendant> = {}): Defendant =>
    ({
      id: 'defendantId1',
      masterDefendantId: 'masterDefendantId1',
      personDefendant: {
        personDetails: {
          firstName: 'Alice',
          lastName: 'Smith'
        }
      },
      offences: [],
      associatedPersons: [],
      prosecutionCaseId: 'prosecutionCaseId1',
      numberOfPreviousConvictionsCited: 0,
      prosecutionAuthorityReference: '',
      witnessStatement: '',
      witnessStatementWelsh: '',
      mitigation: '',
      mitigationWelsh: '',
      ...overrides
    } as Defendant);

  const createHearingPersonDetails = (
    overrides: Partial<HearingPersonDetails> = {}
  ): HearingPersonDetails => ({
    firstName: 'Alice',
    lastName: 'Smith',
    defendantId: 'defendantId1',
    masterDefendantId: 'masterDefendantId1',
    offences: [],
    ...overrides
  });

  const createResolvedResultLine = (
    overrides: Partial<ResolvedDraftResultLine> = {}
  ): ResolvedDraftResultLine =>
    ({
      resultLineId: 'resultLineId1',
      shortCode: 'IMP',
      label: 'Imprisonment',
      orderedDate: '2020-01-01',
      originalText: 'IMP',
      resultDefinitionId: 'resultDefinitionId1',
      resultLevel: 'O',
      resultPrompts: [],
      unresolvedParts: [],
      valid: true,
      caseId: 'caseId1',
      defendantId: 'defendantId1',
      masterDefendantId: 'masterDefendantId1',
      offenceId: 'offenceId1',
      ...overrides
    } as ResolvedDraftResultLine);

  const createDraftResult = (
    resultLines: Record<string, ResolvedDraftResultLine>,
    overrides: Partial<DraftResult> = {}
  ): DraftResult => ({
    hearingId: 'hearingId1',
    hearingDay: '2020-01-01',
    resultLines,
    relations: [],
    shadowListedOffenceIds: [],
    ...overrides
  });

  describe('resultLines mapping', () => {
    describe('category field', () => {
      it('should include category "A" (Ancillary) when present on the result line', () => {
        const line = createResolvedResultLine({ category: 'A' });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toEqual([
          expect.objectContaining<Partial<ResultsLineValidation>>({
            resultLineId: 'resultLineId1',
            category: 'A'
          })
        ]);
      });

      it('should include category "I" (Intermediary) when present on the result line', () => {
        const line = createResolvedResultLine({ category: 'I' });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toEqual([
          expect.objectContaining<Partial<ResultsLineValidation>>({
            resultLineId: 'resultLineId1',
            category: 'I'
          })
        ]);
      });

      it('should include category "F" (Final) when present on the result line', () => {
        const line = createResolvedResultLine({ category: 'F' });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toEqual([
          expect.objectContaining<Partial<ResultsLineValidation>>({
            resultLineId: 'resultLineId1',
            category: 'F'
          })
        ]);
      });

      it('should NOT include category when it is undefined on the result line', () => {
        const line = createResolvedResultLine({ category: undefined });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toHaveLength(1);
        expect(request.resultLines[0]).not.toHaveProperty('category');
      });

      it('should NOT include category when the field is absent from the result line', () => {
        const line = createResolvedResultLine();
        delete (line as any).category;
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toHaveLength(1);
        expect(request.resultLines[0]).not.toHaveProperty('category');
      });
    });

    describe('core fields', () => {
      it('should map id, shortCode, label, defendantId and offenceId from the result line', () => {
        const line = createResolvedResultLine({
          resultLineId: 'resultLineId2',
          shortCode: 'EMONE',
          label: 'Electronic Monitoring',
          defendantId: 'defendantId2',
          offenceId: 'offenceId2'
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).toEqual(
          expect.objectContaining({
            resultLineId: 'resultLineId2',
            shortCode: 'EMONE',
            label: 'Electronic Monitoring',
            defendantId: 'defendantId2',
            offenceId: 'offenceId2'
          })
        );
      });
    });

    describe('isConcurrent field', () => {
      it('should include isConcurrent when the concurrent prompt is present', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'BOOLEAN',
              promptId: 'promptId1',
              promptRef: 'concurrent',
              label: 'Concurrent',
              value: true
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].isConcurrent).toBe(true);
      });

      it('should NOT include isConcurrent when no concurrent prompt exists', () => {
        const line = createResolvedResultLine({ resultPrompts: [] });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).not.toHaveProperty('isConcurrent');
      });
    });

    describe('consecutiveToOffence field', () => {
      it('should include consecutiveToOffence when the prompt is present with a value', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'TXT',
              promptId: 'promptId2',
              promptRef: 'consecutiveToOffenceNumber',
              label: 'Consecutive to',
              value: 'offenceId3'
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].consecutiveToOffence).toBe('offenceId3');
      });

      it('should NOT include consecutiveToOffence when the prompt value is empty', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'TXT',
              promptId: 'promptId2',
              promptRef: 'consecutiveToOffenceNumber',
              label: 'Consecutive to',
              value: ''
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).not.toHaveProperty('consecutiveToOffence');
      });
    });

    describe('combined fields', () => {
      it('should map all optional fields together when all are present', () => {
        const line = createResolvedResultLine({
          resultLineId: 'resultLineId3',
          shortCode: 'IMP',
          label: 'Imprisonment',
          defendantId: 'defendantId1',
          offenceId: 'offenceId1',
          category: 'F',
          resultPrompts: [
            {
              type: 'BOOLEAN',
              promptId: 'promptId1',
              promptRef: 'concurrent',
              label: 'Concurrent',
              value: false
            },
            {
              type: 'TXT',
              promptId: 'promptId2',
              promptRef: 'consecutiveToOffenceNumber',
              label: 'Consecutive to',
              value: 'offenceId2'
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).toEqual({
          resultLineId: 'resultLineId3',
          shortCode: 'IMP',
          label: 'Imprisonment',
          defendantId: 'defendantId1',
          offenceId: 'offenceId1',
          isConcurrent: false,
          consecutiveToOffence: 'offenceId2',
          category: 'F',
          prompts: [
            { promptRef: 'concurrent', promptValue: 'false' },
            { promptRef: 'consecutiveToOffenceNumber', promptValue: 'offenceId2' }
          ]
        });
      });
    });

    describe('prompts field', () => {
      it('should include string-valued prompts in the prompts array', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'DATE',
              promptId: 'p1',
              promptRef: 'endDate',
              label: 'End date',
              value: '2026-10-30'
            },
            {
              type: 'DATE',
              promptId: 'p2',
              promptRef: 'endDateOfTagging',
              label: 'End date of tag',
              value: '2026-12-15'
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'endDate', promptValue: '2026-10-30' },
          { promptRef: 'endDateOfTagging', promptValue: '2026-12-15' }
        ]);
      });

      it('should stringify numeric and boolean prompt values', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'BOOLEAN',
              promptId: 'p1',
              promptRef: 'concurrent',
              label: 'Concurrent',
              value: true
            },
            {
              type: 'NUMBER' as never,
              promptId: 'p2',
              promptRef: 'someNumber',
              label: 'Some number',
              value: 42 as never
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'concurrent', promptValue: 'true' },
          { promptRef: 'someNumber', promptValue: '42' }
        ]);
      });

      it('should filter out prompts whose value is a non-duration array or an object', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'DATE',
              promptId: 'p1',
              promptRef: 'endDate',
              label: 'End date',
              value: '2026-10-30'
            },
            {
              type: 'FIXLM',
              promptId: 'p2',
              promptRef: 'fixedListMultiple',
              label: 'Fixed list multiple',
              value: ['option1', 'option2']
            },
            {
              type: 'ONEOF' as never,
              promptId: 'p3',
              promptRef: 'oneOf',
              label: 'OneOf',
              value: { nested: 'value' } as never
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'endDate', promptValue: '2026-10-30' }
        ]);
      });

      it('should include DURATION prompts serialized as value-unit pairs', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'DURATION',
              promptId: 'p1',
              promptRef: 'duration',
              label: 'Duration',
              value: [{ label: 'WEEKS', value: 4 }]
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'duration', promptValue: '4 WEEKS' }
        ]);
      });

      it('should serialize multi-part DURATION prompt values into a single string', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'DURATION',
              promptId: 'p1',
              promptRef: 'imprisonmentDuration',
              label: 'Imprisonment duration',
              value: [
                { label: 'YEARS', value: 1 },
                { label: 'MONTHS', value: 6 }
              ]
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'imprisonmentDuration', promptValue: '1 YEARS 6 MONTHS' }
        ]);
      });

      it('should include DURATION prompts alongside primitive-valued prompts', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'DATE',
              promptId: 'p1',
              promptRef: 'endDate',
              label: 'End date',
              value: '2026-10-30'
            },
            {
              type: 'DURATION',
              promptId: 'p2',
              promptRef: 'duration',
              label: 'Duration',
              value: [{ label: 'MONTHS', value: 12 }]
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0].prompts).toEqual([
          { promptRef: 'endDate', promptValue: '2026-10-30' },
          { promptRef: 'duration', promptValue: '12 MONTHS' }
        ]);
      });

      it('should NOT include the prompts field when resultPrompts is empty', () => {
        const line = createResolvedResultLine({ resultPrompts: [] });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).not.toHaveProperty('prompts');
      });

      it('should NOT include the prompts field when no prompt value is serializable', () => {
        const line = createResolvedResultLine({
          resultPrompts: [
            {
              type: 'FIXLM',
              promptId: 'p1',
              promptRef: 'fixedListMultiple',
              label: 'Fixed list multiple',
              value: ['option1', 'option2']
            }
          ]
        });
        const draftResult = createDraftResult({ [line.resultLineId]: line });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).not.toHaveProperty('prompts');
      });
    });

    // A conditional-mandatory result (e.g. ELMONDET "Is electronic monitoring required (bail)") is a
    // Yes/No question whose answer the UI only records as the presence of its "Yes" child result
    // line. The validator cannot see parent/child links, so the answer is sent as a prompt keyed by
    // the parent's short code (DR-EMON-017 continuing-EM check).
    describe('conditional-mandatory Yes/No answer', () => {
      const yesChildDefinition = {
        code: 'nordrDefinitionId',
        shortCode: 'NORDR',
        label: 'Notification of electronic monitoring order (bail)',
        ruleType: 'mandatory',
        excludedFromResults: false
      };
      const noChildDefinition = {
        code: 'noChildDefinitionId',
        shortCode: 'NOEM',
        label: 'No electronic monitoring',
        ruleType: 'mandatory',
        excludedFromResults: false,
        childOfTrueResponse: false
      };

      const createConditionalLine = (childResultDefinitions: object[]) =>
        createResolvedResultLine({
          resultLineId: 'elmondetLineId',
          shortCode: 'elmondet',
          label: 'Is electronic monitoring required (bail)',
          category: 'A',
          conditionalMandatory: true,
          childResultDefinitions,
          promptChoices: []
        } as Partial<ResolvedDraftResultLine>);

      const createChildLine = (
        shortCode: string,
        overrides: Partial<ResolvedDraftResultLine> = {}
      ) =>
        createResolvedResultLine({
          resultLineId: `${shortCode}LineId`,
          shortCode,
          label: shortCode,
          category: 'A',
          ...overrides
        });

      const buildDraftResult = (
        lines: ResolvedDraftResultLine[],
        childResultLineIds: string[]
      ): DraftResult =>
        createDraftResult(
          lines.reduce<Record<string, ResolvedDraftResultLine>>(
            (acc, line) => ({ ...acc, [line.resultLineId]: line }),
            {}
          ),
          {
            relations: [
              { resultLineId: 'elmondetLineId', ruleType: 'standalone', childResultLineIds },
              ...childResultLineIds.map(id => ({
                resultLineId: id,
                ruleType: 'mandatory' as const,
                childResultLineIds: [] as string[]
              }))
            ]
          }
        );

      const elmondetLine = (request: { resultLines: ResultsLineValidation[] }) =>
        request.resultLines.find(line => line.resultLineId === 'elmondetLineId');

      it('should send Yes when the "Yes" child result line is present', () => {
        const draftResult = buildDraftResult(
          [createConditionalLine([yesChildDefinition]), createChildLine('nordr')],
          ['nordrLineId']
        );

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(elmondetLine(request).prompts).toEqual([
          { promptRef: 'ELMONDET', promptValue: 'Yes' }
        ]);
      });

      it('should send No when no child result line is present', () => {
        const draftResult = buildDraftResult([createConditionalLine([yesChildDefinition])], []);

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(elmondetLine(request).prompts).toEqual([
          { promptRef: 'ELMONDET', promptValue: 'No' }
        ]);
      });

      it('should send No when the "Yes" child result line has been deleted', () => {
        const draftResult = buildDraftResult(
          [
            createConditionalLine([yesChildDefinition]),
            createChildLine('nordr', { deleted: true } as Partial<ResolvedDraftResultLine>)
          ],
          ['nordrLineId']
        );

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(elmondetLine(request).prompts).toEqual([
          { promptRef: 'ELMONDET', promptValue: 'No' }
        ]);
      });

      it('should send No when the "No" child result line is present', () => {
        const draftResult = buildDraftResult(
          [createConditionalLine([yesChildDefinition, noChildDefinition]), createChildLine('NOEM')],
          ['NOEMLineId']
        );

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(elmondetLine(request).prompts).toEqual([
          { promptRef: 'ELMONDET', promptValue: 'No' }
        ]);
      });

      it('should NOT add an answer prompt to a result line that is not conditional-mandatory', () => {
        const draftResult = createDraftResult({ resultLineId1: createResolvedResultLine() });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines[0]).not.toHaveProperty('prompts');
      });
    });

    describe('filtering', () => {
      it('should exclude deleted result lines', () => {
        const activeLine = createResolvedResultLine({ resultLineId: 'resultLineId1' });
        const deletedLine = createResolvedResultLine({
          resultLineId: 'resultLineId2',
          deleted: true,
          category: 'F'
        });
        const draftResult = createDraftResult({
          [activeLine.resultLineId]: activeLine,
          [deletedLine.resultLineId]: deletedLine
        });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toHaveLength(1);
        expect(request.resultLines[0].resultLineId).toBe('resultLineId1');
      });

      it('should exclude result lines without an offenceId (application-level)', () => {
        const offenceLine = createResolvedResultLine({
          resultLineId: 'resultLineId1',
          offenceId: 'offenceId1'
        });
        const appLine = createResolvedResultLine({
          resultLineId: 'resultLineId2',
          applicationId: 'applicationId1'
        } as any);
        // Remove offenceId to simulate an application-level line
        delete (appLine as any).offenceId;

        const draftResult = createDraftResult({
          [offenceLine.resultLineId]: offenceLine,
          [appLine.resultLineId]: appLine
        });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toHaveLength(1);
        expect(request.resultLines[0].resultLineId).toBe('resultLineId1');
      });

      it('should return an empty array when there are no result lines', () => {
        const draftResult = createDraftResult({});

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toEqual([]);
      });

      it('should handle null/undefined resultLines gracefully', () => {
        const draftResult = createDraftResult({});
        (draftResult as any).resultLines = undefined;

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toEqual([]);
      });
    });

    describe('multiple result lines with different categories', () => {
      it('should correctly map category per result line when multiple lines exist', () => {
        const ancillaryLine = createResolvedResultLine({
          resultLineId: 'resultLineId1',
          shortCode: 'ADJ',
          label: 'Adjournment',
          category: 'A'
        });
        const intermediaryLine = createResolvedResultLine({
          resultLineId: 'resultLineId2',
          shortCode: 'PLEA',
          label: 'Plea',
          category: 'I'
        });
        const finalLine = createResolvedResultLine({
          resultLineId: 'resultLineId3',
          shortCode: 'IMP',
          label: 'Imprisonment',
          category: 'F'
        });
        const noCategoryLine = createResolvedResultLine({
          resultLineId: 'resultLineId4',
          shortCode: 'TEXT',
          label: 'Text'
        });

        const draftResult = createDraftResult({
          [ancillaryLine.resultLineId]: ancillaryLine,
          [intermediaryLine.resultLineId]: intermediaryLine,
          [finalLine.resultLineId]: finalLine,
          [noCategoryLine.resultLineId]: noCategoryLine
        });

        const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), [
          createHearingPersonDetails()
        ]);

        expect(request.resultLines).toHaveLength(4);

        const byId = (id: string) => request.resultLines.find(rl => rl.resultLineId === id)!;

        expect(byId('resultLineId1').category).toBe('A');
        expect(byId('resultLineId2').category).toBe('I');
        expect(byId('resultLineId3').category).toBe('F');
        expect(byId('resultLineId4')).not.toHaveProperty('category');
      });
    });
  });

  describe('top-level request fields', () => {
    it('should map hearingId and hearingDay from the draft result', () => {
      const draftResult = createDraftResult(
        {},
        { hearingId: 'hearingId2', hearingDay: '2025-06-15' }
      );

      const request = buildResultsValidationRequest(draftResult, createMinimalHearing(), []);

      expect(request.hearingId).toBe('hearingId2');
      expect(request.hearingDay).toBe('2025-06-15');
    });

    it('should map courtType from the hearing jurisdictionType', () => {
      const request = buildResultsValidationRequest(
        createDraftResult({}),
        createMinimalHearing({ jurisdictionType: 'CROWN' }),
        []
      );

      expect(request.courtType).toBe('CROWN');
    });
  });

  describe('defendants mapping', () => {
    it('should map defendant fields', () => {
      const defendant = createHearingPersonDetails({
        defendantId: 'defendantId2',
        masterDefendantId: 'masterDefendantId2',
        firstName: 'Bob',
        lastName: 'Jones',
        dateOfBirth: '1990-05-20'
      });

      const request = buildResultsValidationRequest(createDraftResult({}), createMinimalHearing(), [
        defendant
      ]);

      expect(request.defendants).toEqual([
        {
          defendantId: 'defendantId2',
          firstName: 'Bob',
          lastName: 'Jones',
          dateOfBirth: '1990-05-20',
          masterDefendantId: 'masterDefendantId2'
        }
      ]);
    });

    it('should deduplicate defendants by id', () => {
      const def1 = createHearingPersonDetails({ defendantId: 'defendantId1' });
      const def1Dup = createHearingPersonDetails({ defendantId: 'defendantId1' });
      const def2 = createHearingPersonDetails({ defendantId: 'defendantId2' });

      const request = buildResultsValidationRequest(createDraftResult({}), createMinimalHearing(), [
        def1,
        def1Dup,
        def2
      ]);

      expect(request.defendants).toHaveLength(2);
    });

    it('should fallback to empty string when firstName/lastName are not present on the defendant', () => {
      const defendant = createHearingPersonDetails({
        defendantId: 'defendantId4',
        firstName: undefined as any,
        lastName: undefined as any
      });

      const request = buildResultsValidationRequest(createDraftResult({}), createMinimalHearing(), [
        defendant
      ]);

      expect(request.defendants[0].firstName).toBe('');
      expect(request.defendants[0].lastName).toBe('');
    });
  });

  describe('offences mapping', () => {
    it('should map offences from prosecution cases in the hearing', () => {
      const hearing = createMinimalHearing({
        prosecutionCases: [
          {
            id: 'prosecutionCaseId1',
            prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
            defendants: [
              createDefendant({
                offences: [
                  {
                    id: 'offenceId1',
                    offenceCode: 'TH68001',
                    offenceTitle: 'Theft',
                    orderIndex: 1
                  } as any
                ]
              })
            ]
          } as any
        ]
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toEqual([
        {
          offenceId: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          caseUrn: 'caseURN1',
          hasExistingCtlRecord: false,
          isConvicted: false,
          defendantId: 'defendantId1',
          isCivil: false,
          hasActiveElectronicMonitoring: false
        }
      ]);
    });

    it('should map defendantId to the offence from its owning defendant', () => {
      const hearing = createMinimalHearing({
        prosecutionCases: [
          {
            id: 'prosecutionCaseId1',
            prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
            defendants: [
              createDefendant({
                id: 'defendantId1',
                offences: [
                  {
                    id: 'offenceId1',
                    offenceCode: 'TH68001',
                    offenceTitle: 'Theft'
                  } as Partial<Offence> as Offence
                ]
              }),
              createDefendant({
                id: 'defendantId2',
                offences: [
                  {
                    id: 'offenceId2',
                    offenceCode: 'TH68002',
                    offenceTitle: 'Burglary'
                  } as Partial<Offence> as Offence
                ]
              })
            ]
          } as Partial<ProsecutionCaseDetails> as ProsecutionCaseDetails
        ]
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toEqual([
        expect.objectContaining({ offenceId: 'offenceId1', defendantId: 'defendantId1' }),
        expect.objectContaining({ offenceId: 'offenceId2', defendantId: 'defendantId2' })
      ]);
    });

    it('should deduplicate offences by id', () => {
      const offence = {
        id: 'offenceId1',
        offenceCode: 'TH68001',
        offenceTitle: 'Theft',
        orderIndex: 1
      } as any;

      const hearing = createMinimalHearing({
        prosecutionCases: [
          {
            id: 'prosecutionCaseId1',
            prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
            defendants: [
              createDefendant({ offences: [offence] }),
              createDefendant({ id: 'defendantId2', offences: [offence] })
            ]
          } as any
        ]
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toHaveLength(1);
    });

    it('should handle hearing with undefined prosecutionCases', () => {
      const hearing = createMinimalHearing({
        prosecutionCases: undefined as any
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toEqual([]);
    });

    it('should handle prosecution case with undefined defendants', () => {
      const hearing = createMinimalHearing({
        prosecutionCases: [
          {
            id: 'prosecutionCaseId1',
            prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
            defendants: undefined
          } as any
        ]
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toEqual([]);
    });

    it('should handle defendant with undefined offences', () => {
      const hearing = createMinimalHearing({
        prosecutionCases: [
          {
            id: 'prosecutionCaseId1',
            prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
            defendants: [createDefendant({ offences: undefined as any })]
          } as any
        ]
      });

      const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

      expect(request.offences).toEqual([]);
    });

    describe('CTL and conviction flags', () => {
      const buildHearingWithOffence = (offence: object) =>
        createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [createDefendant({ offences: [offence as any] })]
            } as any
          ]
        });

      it('should set hasExistingCtlRecord=false and isConvicted=false when neither is populated', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasExistingCtlRecord: false, isConvicted: false })
        );
      });

      it('should set hasExistingCtlRecord=true when offence.custodyTimeLimit is populated', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          custodyTimeLimit: { timeLimit: '2026-06-01', daysSpent: 10 }
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasExistingCtlRecord: true, isConvicted: false })
        );
      });

      it('should set isConvicted=true when offence.convictionDate is populated', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          convictionDate: '2026-05-18'
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasExistingCtlRecord: false, isConvicted: true })
        );
      });

      it('should set both flags true when both fields are populated', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          custodyTimeLimit: { timeLimit: '2026-06-01', daysSpent: 0 },
          convictionDate: '2026-05-18'
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasExistingCtlRecord: true, isConvicted: true })
        );
      });
    });

    describe('hasActiveElectronicMonitoring field', () => {
      const buildHearingWithOffence = (offence: Partial<Offence>) =>
        createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [createDefendant({ offences: [offence as Offence] })]
            } as ProsecutionCaseDetails
          ]
        });

      it('should set hasActiveElectronicMonitoring=false when no electronic monitoring offences are passed', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasActiveElectronicMonitoring: false })
        );
      });

      it('should set hasActiveElectronicMonitoring=true when the offence id is in the electronic monitoring offences', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1
        });

        const request = buildResultsValidationRequest(
          createDraftResult({}),
          hearing,
          [],
          [{ id: 'offenceId1' } as Offence]
        );

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasActiveElectronicMonitoring: true })
        );
      });

      it('should set hasActiveElectronicMonitoring=false when the offence id is not in the electronic monitoring offences', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1
        });

        const request = buildResultsValidationRequest(
          createDraftResult({}),
          hearing,
          [],
          [{ id: 'offenceId2' } as Offence]
        );

        expect(request.offences[0]).toEqual(
          expect.objectContaining({ hasActiveElectronicMonitoring: false })
        );
      });

      it('should set hasActiveElectronicMonitoring per offence when only some offences are EM offences', () => {
        const hearing = createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [
                createDefendant({
                  offences: ['offenceId1', 'offenceId2'].map(
                    (id, index) =>
                      ({
                        id,
                        offenceCode: 'TH68023',
                        offenceTitle: 'Robbery',
                        orderIndex: index + 1
                      } as Partial<Offence> as Offence)
                  )
                })
              ]
            } as ProsecutionCaseDetails
          ]
        });

        const request = buildResultsValidationRequest(
          createDraftResult({}),
          hearing,
          [],
          [{ id: 'offenceId2' } as Offence]
        );

        expect(request.offences).toEqual([
          expect.objectContaining({
            offenceId: 'offenceId1',
            hasActiveElectronicMonitoring: false
          }),
          expect.objectContaining({ offenceId: 'offenceId2', hasActiveElectronicMonitoring: true })
        ]);
      });
    });

    describe('bailStatus field', () => {
      const buildHearingWithOffence = (offence: object) =>
        createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [createDefendant({ offences: [offence as any] })]
            } as any
          ]
        });

      it('should include bailStatus mapped from bailStatus.code when the offence has a bailStatus object', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          bailStatus: { code: 'B', description: 'Bail', id: 'bailStatusId1' }
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(expect.objectContaining({ bailStatus: 'B' }));
      });

      it('should NOT include bailStatus when the offence has no bailStatus object', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).not.toHaveProperty('bailStatus');
      });

      it('should NOT include bailStatus when the bailStatus object is undefined', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          bailStatus: undefined
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).not.toHaveProperty('bailStatus');
      });

      it('should include bailStatus as undefined-code value when bailStatus object is present but code is missing', () => {
        const hearing = buildHearingWithOffence({
          id: 'offenceId1',
          offenceCode: 'TH68001',
          offenceTitle: 'Theft',
          orderIndex: 1,
          bailStatus: { description: 'Bail', id: 'bailStatusId1' }
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(expect.objectContaining({ bailStatus: undefined }));
      });
    });
  });

  // Jira CRA-38 v3 — "Example combinations that must all pass" (results validator DR-EMON-017; see its
  // contracts/caller-contract.md). Three EM-flagged offences per row. "= Yes" means the Yes/No question
  // has its "Yes" follow-on result (NORDR under ELMONDET, NORDRC under EMREQ); RC / COEW are the parents
  // of the question and their other results, all linked via draftResult.relations.
  // Each question line must reach the validator with the answer prompt, e.g. EMREQ = Yes; without
  // it the validator raises a false error on every continued offence.
  describe('CRA-38 v3 example combinations (DR-EMON-017)', () => {
    const OFFENCE_IDS = ['offence1', 'offence2', 'offence3'];
    const QUESTION_CODES = ['ELMONDET', 'EMREQ'];

    /** One offence's lines and relations; lines[0] is the top-level result of the cell. */
    interface OffenceCell {
      lines: ResolvedDraftResultLine[];
      relations: DraftResultRelation[];
    }

    const hearing = createMinimalHearing({
      prosecutionCases: [
        {
          id: 'prosecutionCaseId1',
          prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
          defendants: [
            createDefendant({
              offences: OFFENCE_IDS.map(
                (id, index) =>
                  ({
                    id,
                    offenceCode: 'TH68023',
                    offenceTitle: 'Robbery',
                    orderIndex: index + 1
                  } as Partial<Offence> as Offence)
              )
            })
          ]
        } as ProsecutionCaseDetails
      ]
    });
    const emOffences = OFFENCE_IDS.map(id => ({ id } as Offence));

    const line = (
      offenceId: string,
      shortCode: string,
      category: string,
      overrides: Partial<ResolvedDraftResultLine> = {}
    ) =>
      createResolvedResultLine({
        resultLineId: `${shortCode}-${offenceId}`,
        shortCode,
        label: shortCode,
        category,
        offenceId,
        ...overrides
      } as Partial<ResolvedDraftResultLine>);

    const question = (
      offenceId: string,
      shortCode: string,
      category: string,
      yesChildShortCode: string
    ) => {
      const conditionalMandatoryFields: Partial<ExtendedResolvedDraftResultLine> = {
        conditionalMandatory: true,
        promptChoices: [],
        childResultDefinitions: [
          {
            code: `${yesChildShortCode}DefinitionId`,
            shortCode: yesChildShortCode.toUpperCase(),
            label: yesChildShortCode,
            ruleType: 'mandatory',
            excludedFromResults: false
          }
        ]
      };
      return line(
        offenceId,
        shortCode,
        category,
        conditionalMandatoryFields as Partial<ResolvedDraftResultLine>
      );
    };

    /** A question answered "Yes": the question line plus its Yes follow-on line as its child. */
    const answeredYes = (
      offenceId: string,
      shortCode: string,
      category: string,
      yesChildShortCode: string,
      childOverrides: Partial<ResolvedDraftResultLine> = {}
    ): OffenceCell => {
      const parent = question(offenceId, shortCode, category, yesChildShortCode);
      const child = line(offenceId, yesChildShortCode, 'A', childOverrides);
      return {
        lines: [parent, child],
        relations: [
          {
            resultLineId: parent.resultLineId,
            ruleType: 'mandatory',
            childResultLineIds: [child.resultLineId]
          },
          { resultLineId: child.resultLineId, ruleType: 'mandatory', childResultLineIds: [] }
        ]
      };
    };

    const merge = (...cells: OffenceCell[]): OffenceCell =>
      cells.reduce<OffenceCell>(
        (acc, cell) => ({
          lines: acc.lines.concat(cell.lines),
          relations: acc.relations.concat(cell.relations)
        }),
        { lines: [], relations: [] }
      );

    const single =
      (
        shortCode: string,
        category: string,
        ruleType: DraftResultRelation['ruleType'] = 'standalone'
      ) =>
      (offenceId: string): OffenceCell => {
        const resultLine = line(offenceId, shortCode, category);
        return {
          lines: [resultLine],
          relations: [{ resultLineId: resultLine.resultLineId, ruleType, childResultLineIds: [] }]
        };
      };

    /** A standalone main result whose children are the top-level results of `children`. */
    const withChildren = (
      offenceId: string,
      shortCode: string,
      category: string,
      children: OffenceCell[]
    ): OffenceCell => {
      const parent = line(offenceId, shortCode, category);
      return merge(
        {
          lines: [parent],
          relations: [
            {
              resultLineId: parent.resultLineId,
              ruleType: 'standalone',
              childResultLineIds: children.map(child => child.lines[0].resultLineId)
            }
          ]
        },
        ...children
      );
    };

    const blank = (): OffenceCell => ({ lines: [], relations: [] });

    /** RC (inc ELMONDET) = Yes: rc (I) → elmondet (A) answered Yes → nordr (A); rc → baic (A). */
    const rcElmondetYes = (offenceId: string) =>
      withChildren(offenceId, 'rc', 'I', [
        answeredYes(offenceId, 'elmondet', 'A', 'nordr'),
        single('baic', 'A', 'optional')(offenceId)
      ]);

    /** COEW (inc EMREQ) = Yes: coew (F) → emreq (I) answered Yes → nordrc (A); coew → upwr, crs (A). */
    const coewEmreqYes = (offenceId: string) =>
      withChildren(offenceId, 'coew', 'F', [
        answeredYes(offenceId, 'emreq', 'I', 'nordrc'),
        single('upwr', 'A', 'optional')(offenceId),
        single('crs', 'A', 'optional')(offenceId)
      ]);

    const emone = single('emone', 'A');
    const neme = single('neme', 'A');

    type CellBuilder = (offenceId: string) => OffenceCell;

    const buildRow = (cells: CellBuilder[]) => {
      const offenceCells = cells.map((cell, index) => cell(OFFENCE_IDS[index]));
      const row = merge(...offenceCells);
      const draftResult = createDraftResult(
        row.lines.reduce<Record<string, ResolvedDraftResultLine>>(
          (acc, resultLine) => ({ ...acc, [resultLine.resultLineId]: resultLine }),
          {}
        ),
        { relations: row.relations }
      );
      return { row, offenceCells, draftResult };
    };

    const rows: { name: string; cells: CellBuilder[] }[] = [
      { name: 'Row 1 — All ended — EMONE / EMONE / EMONE', cells: [emone, emone, emone] },
      {
        name: 'Row 2 — All continued — RC (inc ELMONDET) = Yes ×3',
        cells: [rcElmondetYes, rcElmondetYes, rcElmondetYes]
      },
      {
        name: 'Row 3 — All continued — COEW (inc EMREQ) = Yes ×3',
        cells: [coewEmreqYes, coewEmreqYes, coewEmreqYes]
      },
      {
        name: 'Row 4 — Mixed continue / end — COEW (inc EMREQ) = Yes / EMONE / EMONE',
        cells: [coewEmreqYes, emone, emone]
      },
      {
        name: 'Row 5 — Mixed continue / end — RC (inc ELMONDET) = Yes / EMONE / EMONE',
        cells: [rcElmondetYes, emone, emone]
      },
      {
        name: 'Row 6 — Mixed with blank — RC (inc ELMONDET) = Yes / EMONE / no result',
        cells: [rcElmondetYes, emone, blank]
      },
      { name: 'Row 7 — All blank — no result ×3', cells: [blank, blank, blank] },
      {
        name: 'Row 8 — Exempt main result — NHMC / A / ADJNN',
        cells: [single('nhmc', 'I'), single('a', 'I'), single('adjnn', 'I')]
      },
      {
        name: 'Row 9 — Ancillary only — ODIR / SMP / no result',
        cells: [single('odir', 'A'), single('smp', 'A'), blank]
      },
      { name: 'Row 10 — All ended (NEME) — NEME / NEME / NEME', cells: [neme, neme, neme] },
      { name: 'Row 11 — Mixed ending results — EMONE / NEME / NEME', cells: [emone, neme, neme] },
      {
        name: 'Row 12 — Mixed continue / end — RC (inc ELMONDET) = Yes / NEME / EMONE',
        cells: [rcElmondetYes, neme, emone]
      }
    ];

    it.each(rows)(
      '$name: flags every offence and sends Yes on every answered question',
      ({ cells }) => {
        const { offenceCells, draftResult } = buildRow(cells);

        const request = buildResultsValidationRequest(draftResult, hearing, [], emOffences);

        expect(request.offences.map(offence => offence.hasActiveElectronicMonitoring)).toEqual([
          true,
          true,
          true
        ]);
        OFFENCE_IDS.forEach((offenceId, index) => {
          expect(
            request.resultLines
              .filter(resultLine => resultLine.offenceId === offenceId)
              .map(resultLine => resultLine.shortCode)
              .sort()
          ).toEqual(offenceCells[index].lines.map(resultLine => resultLine.shortCode).sort());
        });
        // Fixtures carry no other prompts, so each line's full prompts value is asserted: the
        // question lines carry exactly <CODE>=Yes and no other line carries any prompt at all.
        request.resultLines.forEach(resultLine => {
          const code = resultLine.shortCode.toUpperCase();
          expect(resultLine.prompts).toEqual(
            QUESTION_CODES.includes(code) ? [{ promptRef: code, promptValue: 'Yes' }] : undefined
          );
        });
      }
    );

    describe('EMREQ (category I) controls', () => {
      const emreqLine = (request: { resultLines: ResultsLineValidation[] }) =>
        request.resultLines.find(resultLine => resultLine.shortCode === 'emreq');

      it('should send EMREQ=Yes and keep category I when the NORDRC child is present', () => {
        const { draftResult } = buildRow([coewEmreqYes, blank, blank]);

        const request = buildResultsValidationRequest(draftResult, hearing, [], emOffences);

        expect(emreqLine(request)).toEqual(
          expect.objectContaining({
            category: 'I',
            prompts: [{ promptRef: 'EMREQ', promptValue: 'Yes' }]
          })
        );
      });

      it('should send EMREQ=No when no follow-on result was added', () => {
        const { draftResult } = buildRow([
          offenceId =>
            withChildren(offenceId, 'coew', 'F', [
              {
                lines: [question(offenceId, 'emreq', 'I', 'nordrc')],
                relations: [
                  {
                    resultLineId: `emreq-${offenceId}`,
                    ruleType: 'mandatory',
                    childResultLineIds: []
                  }
                ]
              }
            ]),
          blank,
          blank
        ]);

        const request = buildResultsValidationRequest(draftResult, hearing, [], emOffences);

        expect(emreqLine(request).prompts).toEqual([{ promptRef: 'EMREQ', promptValue: 'No' }]);
      });

      it('should send EMREQ=No when the NORDRC follow-on result has been deleted', () => {
        const { draftResult } = buildRow([
          offenceId =>
            withChildren(offenceId, 'coew', 'F', [
              answeredYes(offenceId, 'emreq', 'I', 'nordrc', { deleted: true })
            ]),
          blank,
          blank
        ]);

        const request = buildResultsValidationRequest(draftResult, hearing, [], emOffences);

        expect(emreqLine(request).prompts).toEqual([{ promptRef: 'EMREQ', promptValue: 'No' }]);
        expect(request.resultLines.map(resultLine => resultLine.shortCode)).not.toContain('nordrc');
      });
    });
  });
});

describe('buildShareValidationErrorSummary', () => {
  it('should return an empty summary when no validation failure is provided', () => {
    expect(buildShareValidationErrorSummary(null)).toEqual([]);
    expect(buildShareValidationErrorSummary({})).toEqual([]);
  });

  it('should create one summary error per affected offence anchored to the offence', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: ['top level message'],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          validationLevel: 'OFFENCE',
          affectedOffences: [
            { offenceId: 'offence-1', message: 'error validation number 1' },
            { offenceId: 'offence-2', message: 'error validation number 2' }
          ]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-offence-1',
        message: 'error validation number 1',
        shouldFocus: false
      },
      {
        id: 'results-validation-error-offence-2',
        message: 'error validation number 2',
        shouldFocus: false
      }
    ]);
  });

  it('should create summary errors anchored to affected defendants', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'DEF-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          validationLevel: 'DEFENDANT',
          affectedDefendants: [{ defendantId: 'defendant-1', message: 'defendant level error' }]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-defendant-1',
        message: 'defendant level error',
        shouldFocus: false
      }
    ]);
  });

  it('should use the issue message when an issue has no affected offences or defendants', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          message: 'general validation error'
        }
      ]
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'general validation error', shouldFocus: false }
    ]);
  });

  it('should fall back to the top level error messages when there are no validation issues', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: ['first error', 'second error'],
      validationIssues: []
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'first error', shouldFocus: false },
      { id: 'results-validation-error-1', message: 'second error', shouldFocus: false }
    ]);
  });

  it('should keep summary error ids unique when multiple issues affect the same offence', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [{ offenceId: 'offence-1', message: 'first error' }]
        },
        {
          ruleId: 'DISW-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [{ offenceId: 'offence-1', message: 'second error' }]
        }
      ]
    });

    expect(summary.map(error => error.id)).toEqual([
      'results-validation-error-offence-1',
      'results-validation-error-offence-1-2'
    ]);
  });

  it('should drop affected offences and defendants that carry no message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [
            { offenceId: 'offence-1', message: 'kept offence error' },
            { offenceId: 'offence-2', message: '' }
          ],
          affectedDefendants: [
            { defendantId: 'defendant-1', message: 'kept defendant error' },
            { defendantId: 'defendant-2', message: '' }
          ]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-offence-1',
        message: 'kept offence error',
        shouldFocus: false
      },
      {
        id: 'results-validation-error-defendant-1',
        message: 'kept defendant error',
        shouldFocus: false
      }
    ]);
  });

  it('should fall back to the issue message when its affected offences all lack a message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          message: 'issue level message',
          affectedOffences: [{ offenceId: 'offence-1' }]
        }
      ]
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'issue level message', shouldFocus: false }
    ]);
  });

  it('should produce no entry when an issue has neither an affected message nor an issue message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedDefendants: [{ defendantId: 'defendant-1', message: '' }]
        }
      ]
    });

    expect(summary).toEqual([]);
  });
});

describe('buildShareValidationErrorSummary', () => {
  it('should return an empty summary when no validation failure is provided', () => {
    expect(buildShareValidationErrorSummary(null)).toEqual([]);
    expect(buildShareValidationErrorSummary({})).toEqual([]);
  });

  it('should create one summary error per affected offence anchored to the offence', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: ['top level message'],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          validationLevel: 'OFFENCE',
          affectedOffences: [
            { offenceId: 'offence-1', message: 'error validation number 1' },
            { offenceId: 'offence-2', message: 'error validation number 2' }
          ]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-offence-1',
        message: 'error validation number 1',
        shouldFocus: false
      },
      {
        id: 'results-validation-error-offence-2',
        message: 'error validation number 2',
        shouldFocus: false
      }
    ]);
  });

  it('should create summary errors anchored to affected defendants', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'DEF-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          validationLevel: 'DEFENDANT',
          affectedDefendants: [{ defendantId: 'defendant-1', message: 'defendant level error' }]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-defendant-1',
        message: 'defendant level error',
        shouldFocus: false
      }
    ]);
  });

  it('should use the issue message when an issue has no affected offences or defendants', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          message: 'general validation error'
        }
      ]
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'general validation error', shouldFocus: false }
    ]);
  });

  it('should fall back to the top level error messages when there are no validation issues', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: ['first error', 'second error'],
      validationIssues: []
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'first error', shouldFocus: false },
      { id: 'results-validation-error-1', message: 'second error', shouldFocus: false }
    ]);
  });

  it('should keep summary error ids unique when multiple issues affect the same offence', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [{ offenceId: 'offence-1', message: 'first error' }]
        },
        {
          ruleId: 'DISW-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [{ offenceId: 'offence-1', message: 'second error' }]
        }
      ]
    });

    expect(summary.map(error => error.id)).toEqual([
      'results-validation-error-offence-1',
      'results-validation-error-offence-1-2'
    ]);
  });

  it('should drop affected offences and defendants that carry no message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'CTL-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedOffences: [
            { offenceId: 'offence-1', message: 'kept offence error' },
            { offenceId: 'offence-2', message: '' }
          ],
          affectedDefendants: [
            { defendantId: 'defendant-1', message: 'kept defendant error' },
            { defendantId: 'defendant-2', message: '' }
          ]
        }
      ]
    });

    expect(summary).toEqual([
      {
        id: 'results-validation-error-offence-1',
        message: 'kept offence error',
        shouldFocus: false
      },
      {
        id: 'results-validation-error-defendant-1',
        message: 'kept defendant error',
        shouldFocus: false
      }
    ]);
  });

  it('should fall back to the issue message when its affected offences all lack a message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          message: 'issue level message',
          affectedOffences: [{ offenceId: 'offence-1' }]
        }
      ]
    });

    expect(summary).toEqual([
      { id: 'results-validation-error-0', message: 'issue level message', shouldFocus: false }
    ]);
  });

  it('should produce no entry when an issue has neither an affected message nor an issue message', () => {
    const summary = buildShareValidationErrorSummary({
      errorMessages: [],
      validationIssues: [
        {
          ruleId: 'GEN-001',
          severity: ValidationIssueSeverityEnum.ERROR,
          affectedDefendants: [{ defendantId: 'defendant-1', message: '' }]
        }
      ]
    });

    expect(summary).toEqual([]);
  });
});
