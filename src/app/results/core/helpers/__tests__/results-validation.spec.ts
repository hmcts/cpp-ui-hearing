import { CourtApplication } from '../../../../core/model/court-application';
import { Defendant } from '../../../../core/model/defendant';
import { HearingDetail } from '../../../../core/model/hearing-detail';
import { HearingPersonDetails } from '../../../../core/model/hearing-person-details';
import { Offence } from '../../../../core/model/offence';
import { ProsecutionCaseDetails } from '../../../../core/model/shared/prosecution-case-details';
import { DraftResult, ResolvedDraftResultLine } from '../../../results.interfaces';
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
          isCivil: false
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
                  } as Offence
                ]
              }),
              createDefendant({
                id: 'defendantId2',
                offences: [
                  {
                    id: 'offenceId2',
                    offenceCode: 'TH68002',
                    offenceTitle: 'Burglary'
                  } as Offence
                ]
              })
            ]
          } as ProsecutionCaseDetails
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

    describe('bailStatus field', () => {
      const buildHearingWithOffence = (offence: object) =>
        createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [createDefendant({ offences: [offence as Offence] })]
            } as ProsecutionCaseDetails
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

    describe('caseMarkers field', () => {
      const defaultOffence = {
        id: 'offenceId1',
        offenceCode: 'TH68001',
        offenceTitle: 'Theft',
        orderIndex: 1
      };

      const buildHearingWithCase = (caseOverrides: object, offence: object = defaultOffence) =>
        createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              defendants: [createDefendant({ offences: [offence as Offence] })],
              ...caseOverrides
            } as ProsecutionCaseDetails
          ]
        });

      it('should include caseMarkers mapped from markerTypeCode when the case has caseMarkers', () => {
        const hearing = buildHearingWithCase({
          caseMarkers: [
            { id: 'marker1', markerTypeCode: 'DV' },
            { id: 'marker2', markerTypeCode: 'YP' }
          ]
        });
        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).toEqual(expect.objectContaining({ caseMarkers: ['DV', 'YP'] }));
      });

      it('should include a single-element caseMarkers array when only one marker is present', () => {
        const hearing = buildHearingWithCase({
          caseMarkers: [{ id: 'marker1', markerTypeCode: 'VUL' }]
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0].caseMarkers).toEqual(['VUL']);
      });

      it('should NOT include caseMarkers when the case has no caseMarkers property', () => {
        const hearing = buildHearingWithCase({});

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).not.toHaveProperty('caseMarkers');
      });

      it('should NOT include caseMarkers when caseMarkers is an empty array', () => {
        const hearing = buildHearingWithCase({ caseMarkers: [] });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).not.toHaveProperty('caseMarkers');
      });

      it('should NOT include caseMarkers when caseMarkers is undefined', () => {
        const hearing = buildHearingWithCase({ caseMarkers: undefined });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences[0]).not.toHaveProperty('caseMarkers');
      });

      it('should apply the same caseMarkers to every offence/defendant within the same case', () => {
        const hearing = createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              caseMarkers: [{ id: 'marker1', markerTypeCode: 'DV' }],
              defendants: [
                createDefendant({
                  id: 'defendantId1',
                  offences: [
                    {
                      id: 'offenceId1',
                      offenceCode: 'TH68001',
                      offenceTitle: 'Theft'
                    } as Offence
                  ]
                }),
                createDefendant({
                  id: 'defendantId2',
                  offences: [
                    {
                      id: 'offenceId2',
                      offenceCode: 'TH68002',
                      offenceTitle: 'Burglary'
                    } as Offence
                  ]
                })
              ]
            } as ProsecutionCaseDetails
          ]
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        expect(request.offences).toEqual([
          expect.objectContaining({ offenceId: 'offenceId1', caseMarkers: ['DV'] }),
          expect.objectContaining({ offenceId: 'offenceId2', caseMarkers: ['DV'] })
        ]);
      });

      it('should scope caseMarkers to their own case when multiple prosecution cases are present', () => {
        const hearing = createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              caseMarkers: [{ id: 'marker1', markerTypeCode: 'DV' }],
              defendants: [
                createDefendant({
                  id: 'defendantId1',
                  offences: [
                    {
                      id: 'offenceId1',
                      offenceCode: 'TH68001',
                      offenceTitle: 'Theft'
                    } as Offence
                  ]
                })
              ]
            } as ProsecutionCaseDetails,
            {
              id: 'prosecutionCaseId2',
              prosecutionCaseIdentifier: { caseURN: 'caseURN2' },
              defendants: [
                createDefendant({
                  id: 'defendantId2',
                  offences: [
                    {
                      id: 'offenceId2',
                      offenceCode: 'TH68002',
                      offenceTitle: 'Burglary'
                    } as Offence
                  ]
                })
              ]
            } as ProsecutionCaseDetails
          ]
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        const byId = (id: string) => request.offences.find(o => o.offenceId === id)!;
        expect(byId('offenceId1').caseMarkers).toEqual(['DV']);
        expect(byId('offenceId2')).not.toHaveProperty('caseMarkers');
      });

      // DR-DV-018 AC10 (CRA-383): the validator ignores offences that do not carry the case's markers,
      // so application offences must never carry them, even when the linked case is DV-marked.
      it('should NOT include caseMarkers on a court application offence even when the linked case is DV-marked', () => {
        const hearing = createMinimalHearing({
          prosecutionCases: [
            {
              id: 'prosecutionCaseId1',
              prosecutionCaseIdentifier: { caseURN: 'caseURN1' },
              caseMarkers: [{ id: 'marker1', markerTypeCode: 'DV' }],
              defendants: [createDefendant({ offences: [defaultOffence as Offence] })]
            } as ProsecutionCaseDetails
          ],
          courtApplications: [
            {
              id: 'applicationId1',
              subject: {
                masterDefendant: {
                  masterDefendantId: 'masterDefendantId2',
                  personDefendant: { personDetails: { firstName: 'Alex', lastName: 'Smith' } },
                  defendantCase: [{ caseReference: 'caseURN1', defendantId: 'defendantId1' }]
                }
              },
              courtApplicationCases: [
                {
                  offences: [
                    {
                      id: 'applicationOffenceId1',
                      offenceCode: 'CJ03510',
                      offenceTitle: 'Breach',
                      orderIndex: 1
                    }
                  ]
                }
              ]
            } as unknown as CourtApplication
          ]
        });

        const request = buildResultsValidationRequest(createDraftResult({}), hearing, []);

        const byId = (id: string) => request.offences.find(o => o.offenceId === id)!;
        expect(byId('offenceId1').caseMarkers).toEqual(['DV']);
        expect(byId('applicationOffenceId1')).toEqual(
          expect.objectContaining({ caseUrn: 'caseURN1', defendantId: 'defendantId1' })
        );
        expect(byId('applicationOffenceId1')).not.toHaveProperty('caseMarkers');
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
