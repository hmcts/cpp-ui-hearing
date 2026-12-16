import { readFileSync } from 'fs';
import Ajv, { ErrorObject, ValidateFunction } from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';
import { HearingDetail, JurisdictionType } from '../../../../core/model/hearing-detail';
import { HearingPersonDetails } from '../../../../core/model/hearing-person-details';
import { DraftResult, ResolvedDraftResultLine } from '../../../results.interfaces';
import {
  ResultsValidationResponse,
  ValidationIssueSeverityEnum
} from '../../../results-validation.interfaces';
import { buildResultsValidationRequest } from '../results-validation';

/**
 * Contract test between the UI and the results validator.
 *
 * The UI calls the validator directly (ResultsValidationService) with a request built by
 * buildResultsValidationRequest and reads the response through hand-written interfaces.
 * This spec checks both against the validator's OpenAPI spec, read from
 * hmcts/api-cp-crime-hearing-results-validator (src/main/resources/openapi/openapi-spec.yml)
 * at the tag pinned in package.json (resultsValidatorSpec.version). The jest global setup
 * (scripts/fetch-results-validator-spec.js) downloads it; to move to a new validator version,
 * change the pinned version. Set RESULTS_VALIDATOR_SPEC_FILE to check against a local copy.
 *
 * Schemas are checked twice: as published, and in a strict copy where every object schema
 * has additionalProperties: false, so a field the UI sends or reads that the spec does not
 * define is reported instead of being silently ignored by the validator.
 */
const SPEC_VERSION = process.env.RESULTS_VALIDATOR_SPEC_VERSION;
const SPEC_ID = 'results-validator-openapi';

type JsonSchema = Record<string, unknown>;

const REQUIRED_SCHEMAS = ['DraftValidationRequest', 'DraftValidationResponse'];

const loadSpec = (): JsonSchema => {
  if (process.env.RESULTS_VALIDATOR_SPEC_ERROR) {
    throw new Error(process.env.RESULTS_VALIDATOR_SPEC_ERROR);
  }
  const specFile = process.env.RESULTS_VALIDATOR_SPEC_FILE;
  if (!specFile) {
    throw new Error(
      'RESULTS_VALIDATOR_SPEC_FILE is not set: run this spec through jest.config.js, whose ' +
        'global setup downloads the results validator OpenAPI spec'
    );
  }
  const spec = parse(readFileSync(specFile, 'utf8')) as JsonSchema;
  const schemas = ((spec.components || {}) as JsonSchema).schemas as JsonSchema | undefined;
  const missing = REQUIRED_SCHEMAS.filter(
    name => !(schemas && schemas[name] && (schemas[name] as JsonSchema).properties)
  );
  if (!String(spec.openapi || '').startsWith('3.') || missing.length) {
    throw new Error(
      `${specFile} is not the results validator OpenAPI spec (missing: ${
        missing.join(', ') || 'openapi 3 version'
      })`
    );
  }
  return spec;
};

const withNoAdditionalProperties = (node: unknown): unknown => {
  if (Array.isArray(node)) {
    return node.map(withNoAdditionalProperties);
  }
  if (node && typeof node === 'object') {
    const copy: JsonSchema = {};
    Object.entries(node as JsonSchema).forEach(([key, value]) => {
      copy[key] = withNoAdditionalProperties(value);
    });
    if (copy.type === 'object' && copy.properties && copy.additionalProperties === undefined) {
      copy.additionalProperties = false;
    }
    return copy;
  }
  return node;
};

const compileSchemas = (spec: JsonSchema) => {
  const ajv = new Ajv({ strict: false, allErrors: true });
  addFormats(ajv);
  ajv.addSchema({ $id: SPEC_ID, components: spec.components }, SPEC_ID);
  const compile = (name: string): ValidateFunction =>
    ajv.compile({ $ref: `${SPEC_ID}#/components/schemas/${name}` });
  return {
    request: compile('DraftValidationRequest'),
    response: compile('DraftValidationResponse')
  };
};

const describeErrors = (errors: ErrorObject[] | null | undefined): string =>
  (errors || [])
    .map(error => `${error.instancePath || '/'} ${error.message} ${JSON.stringify(error.params)}`)
    .join('\n');

const expectValid = (validate: ValidateFunction, payload: unknown) => {
  // JSON round trip: the UI sends the payload as JSON, so undefined fields are dropped.
  const valid = validate(JSON.parse(JSON.stringify(payload)));
  expect(valid ? '' : describeErrors(validate.errors)).toBe('');
};

describe('results validator contract (OpenAPI ' + SPEC_VERSION + ')', () => {
  const spec = loadSpec();
  const published = compileSchemas(spec);
  const strict = compileSchemas(withNoAdditionalProperties(spec) as JsonSchema);

  const personDefendant = (firstName: string, lastName: string, dateOfBirth?: string) => ({
    personDetails: { firstName, lastName, dateOfBirth }
  });

  const createHearing = (jurisdictionType: JurisdictionType = 'MAGISTRATES'): HearingDetail =>
    ({
      id: 'hearingId1',
      jurisdictionType,
      prosecutionCases: [
        {
          id: 'prosecutionCaseId1',
          prosecutionCaseIdentifier: { caseURN: 'CASEURN1' },
          defendants: [
            {
              id: 'defendantId1',
              masterDefendantId: 'masterDefendantId1',
              personDefendant: personDefendant('Alice', 'Smith', '1990-05-01'),
              offences: [
                {
                  id: 'offenceId1',
                  offenceCode: 'TH68001',
                  offenceTitle: 'Theft',
                  orderIndex: 1,
                  convictionDate: '2026-12-01',
                  custodyTimeLimit: { timeLimit: '2027-01-01' },
                  bailStatus: { code: 'C' }
                },
                {
                  id: 'offenceId2',
                  offenceCode: 'TH68002',
                  offenceTitle: 'Burglary',
                  orderIndex: 2
                }
              ]
            }
          ]
        }
      ],
      courtApplications: [
        {
          id: 'applicationId1',
          subject: {
            masterDefendant: {
              masterDefendantId: 'masterDefendantId2',
              personDefendant: personDefendant('Bob', 'Jones', '2008-02-03'),
              defendantCase: [{ caseReference: 'CASEURN2', defendantId: 'defendantId2' }]
            }
          },
          courtApplicationCases: [
            {
              caseStatus: 'INACTIVE',
              offences: [
                {
                  id: 'offenceId3',
                  offenceCode: 'CJ03510',
                  offenceTitle: 'Breach of community order',
                  orderIndex: 1
                }
              ]
            }
          ]
        }
      ]
    } as unknown as HearingDetail);

  const createDefendants = (): HearingPersonDetails[] => [
    {
      defendantId: 'defendantId1',
      masterDefendantId: 'masterDefendantId1',
      firstName: 'Alice',
      lastName: 'Smith',
      dateOfBirth: '1990-05-01',
      offences: []
    } as HearingPersonDetails,
    {
      defendantId: 'defendantId2',
      masterDefendantId: 'masterDefendantId2',
      firstName: 'Bob',
      lastName: 'Jones',
      dateOfBirth: '2008-02-03',
      offences: []
    } as HearingPersonDetails
  ];

  const createResultLine = (
    overrides: Partial<ResolvedDraftResultLine> = {}
  ): ResolvedDraftResultLine =>
    ({
      resultLineId: 'resultLineId1',
      shortCode: 'IMP',
      label: 'Imprisonment',
      orderedDate: '2026-12-16',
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

  const createDraftResult = (lines: ResolvedDraftResultLine[]): DraftResult => ({
    hearingId: 'hearingId1',
    hearingDay: '2026-12-16',
    resultLines: lines.reduce(
      (acc, line) => ({ ...acc, [line.resultLineId]: line }),
      {} as Record<string, ResolvedDraftResultLine>
    ),
    relations: [],
    shadowListedOffenceIds: []
  });

  const createFullDraftResult = (): DraftResult =>
    createDraftResult([
      createResultLine({
        resultLineId: 'resultLineId1',
        category: 'F',
        resultPrompts: [
          {
            type: 'BOOLEAN',
            promptId: 'p1',
            promptRef: 'concurrent',
            label: 'Concurrent',
            value: true
          },
          {
            type: 'DURATION',
            promptId: 'p2',
            promptRef: 'imprisonmentPeriod',
            label: 'Imprisonment period',
            value: [{ label: 'MONTHS', value: 6 }]
          }
        ]
      }),
      createResultLine({
        resultLineId: 'resultLineId2',
        offenceId: 'offenceId2',
        category: 'F',
        resultPrompts: [
          {
            type: 'TXT',
            promptId: 'p3',
            promptRef: 'consecutiveToOffenceNumber',
            label: 'Consecutive to',
            value: '1'
          }
        ]
      }),
      createResultLine({
        resultLineId: 'resultLineId3',
        shortCode: 'COEW',
        label: 'Community order England / Wales',
        defendantId: 'defendantId2',
        masterDefendantId: 'masterDefendantId2',
        offenceId: 'offenceId3',
        category: 'F',
        resultPrompts: [
          {
            type: 'DATE',
            promptId: 'p4',
            promptRef: 'endDate',
            label: 'End date',
            value: '2027-12-15'
          }
        ]
      })
    ]);

  describe('DraftValidationRequest built by buildResultsValidationRequest', () => {
    it('should match the spec for a full request', () => {
      const request = buildResultsValidationRequest(
        createFullDraftResult(),
        createHearing(),
        createDefendants()
      );

      expect(request.resultLines.length).toBe(3);
      expect(request.offences.length).toBe(3);
      expectValid(published.request, request);
      expectValid(strict.request, request);
    });

    it('should match the spec for a request with no result lines and no offences', () => {
      const hearing = {
        id: 'hearingId1',
        jurisdictionType: 'CROWN',
        prosecutionCases: []
      } as unknown as HearingDetail;

      const request = buildResultsValidationRequest(createDraftResult([]), hearing, []);

      expectValid(strict.request, request);
    });

    (['MAGISTRATES', 'CROWN', 'YOUTH'] as JurisdictionType[]).forEach(courtType => {
      it(`should send courtType ${courtType} as a value the spec accepts`, () => {
        const request = buildResultsValidationRequest(
          createFullDraftResult(),
          createHearing(courtType),
          createDefendants()
        );

        expectValid(strict.request, request);
      });
    });

    // Known mismatch: for an organisation defendant the UI's hearing selectors set dateOfBirth
    // to '' and the request sends "dateOfBirth": "", but DefendantDto.dateOfBirth is
    // format: date. Enable once the UI omits an unknown date of birth.
    xit('should not send an empty dateOfBirth for an organisation defendant', () => {
      const request = buildResultsValidationRequest(createDraftResult([]), createHearing(), [
        {
          defendantId: 'defendantId3',
          firstName: 'Acme Ltd',
          lastName: '',
          dateOfBirth: '',
          offences: []
        } as HearingPersonDetails
      ]);

      expectValid(strict.request, request);
    });
  });

  describe('DraftValidationResponse as read by the UI', () => {
    const createResponse = (
      overrides: Partial<ResultsValidationResponse> = {}
    ): ResultsValidationResponse => ({
      validationId: 'validationId1',
      timestamp: '2026-12-16T10:15:30.000Z',
      mode: 'DRAFT',
      rulesEvaluated: ['DR-SENT-001', 'DR-CTL-003'],
      isValid: true,
      errors: { errorMessages: [], validationIssues: [] },
      warnings: [],
      processingTimeMs: 12,
      ...overrides
    });

    it('should match the spec for an OFFENCE-level error', () => {
      const response = createResponse({
        isValid: false,
        errors: {
          errorMessages: ['Offence/counts 1, 2 do not include details of concurrency'],
          validationIssues: [
            {
              ruleId: 'DR-SENT-001',
              severity: ValidationIssueSeverityEnum.ERROR,
              validationLevel: 'OFFENCE',
              affectedResultCodes: ['IMP'],
              affectedOffences: [
                {
                  offenceId: 'offenceId1',
                  offenceTitle: 'Theft',
                  message: 'Add concurrent or consecutive details'
                }
              ]
            }
          ]
        }
      });

      expectValid(published.response, response);
      expectValid(strict.response, response);
    });

    it('should match the spec for a DEFENDANT-level warning', () => {
      const response = createResponse({
        warnings: [
          {
            ruleId: 'DR-URG-008',
            severity: ValidationIssueSeverityEnum.WARNING,
            validationLevel: 'DEFENDANT',
            affectedDefendants: [
              { defendantId: 'defendantId1', message: 'Urgent result may be missing' }
            ]
          }
        ]
      });

      expectValid(published.response, response);
      expectValid(strict.response, response);
    });

    // Known mismatch: the UI's ValidationIssue has a top-level message that
    // buildShareValidationErrorSummary falls back to, but the spec's ValidationIssue has no
    // message property, so the validator never sends it. Enable once the UI and the spec agree.
    xit('should only read ValidationIssue fields the spec defines', () => {
      const response = createResponse({
        warnings: [
          {
            ruleId: 'DR-CTL-003',
            severity: ValidationIssueSeverityEnum.WARNING,
            message: 'Custody time limit missing'
          }
        ]
      });

      expectValid(strict.response, response);
    });
  });
});
