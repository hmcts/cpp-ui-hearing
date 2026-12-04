import { DraftResultPrompt, ShareableResultPrompt } from '../../../results/results.interfaces';
import { BulkParsedResult, BulkResultEntry, TemplateResultLine } from '../../model';
import {
  toTemplatePrompt,
  toTemplateResultLine,
  toTemplateResultLines
} from '../bulk-result-template.helper';

// contract 0.2.0, additionalProperties: false
const TEMPLATE_RESULT_LINE_PROPERTIES = [
  'lineId',
  'childLineIds',
  'resultDefinitionId',
  'shortCode',
  'resultLabel',
  'level',
  'category',
  'nonStandaloneAncillaryResult',
  'autoPopulateBooleanResult',
  'prompts'
];
const TEMPLATE_PROMPT_PROPERTIES = ['id', 'promptRef', 'label', 'value', 'welshValue'];

const prompt = (
  type: DraftResultPrompt['type'],
  promptRef: string,
  value: unknown,
  extras: Partial<DraftResultPrompt> = {}
): DraftResultPrompt => ({
  type,
  promptId: `${promptRef}-id`,
  promptRef,
  label: `${promptRef} label`,
  value,
  ...extras
});

// a parsed result as reference data's notepad parse returns it, with the fields the
// template must not carry
const parsed = (overrides: Partial<BulkParsedResult>): BulkParsedResult =>
  ({
    orderedDate: '2026-12-01',
    originalText: overrides.shortCode,
    resultLevel: 'O',
    conditionalMandatory: false,
    excludedFromResults: false,
    promptChoices: [{ code: 'choice', promptRef: 'choice', type: 'TXT' }],
    childResultDefinitions: [],
    resultDefinitionGroup: 'Enforcement,BulkResulting',
    unscheduled: false,
    bailStatusCode: 'U',
    resultLineId: 'parse-line-id',
    unresolvedParts: [],
    resolvedResultPrompts: [],
    ...overrides
  } as BulkParsedResult);

const entry = (
  id: string,
  parsedResult: BulkParsedResult | null,
  resultPrompts: DraftResultPrompt[],
  status: BulkResultEntry['status'] = 'saved'
): BulkResultEntry => ({
  id,
  shortCode: parsedResult?.shortCode ?? 'X',
  label: parsedResult?.label ?? 'X',
  status,
  parsedResult,
  resultPrompts,
  errorMessage: null
});

const WDN = parsed({
  resultDefinitionId: '9cf32c02-3851-4c3b-83c3-f0861cf00a01',
  shortCode: 'WDN',
  label: 'Enforcement warrant withdrawn',
  category: 'F',
  nonStandaloneAncillaryResult: false
});
const NBWT = parsed({
  resultDefinitionId: '3f68a99b-0000-4000-8000-000000000001',
  shortCode: 'NBWT',
  label: 'Enforcement warrant without bail',
  category: 'F'
});
const BWTD = parsed({
  resultDefinitionId: '6069e7b4-0000-4000-8000-000000000002',
  shortCode: 'BWTD',
  label: 'Enforcement warrant with bail (dated)',
  category: 'F'
});
const BWTU = parsed({
  resultDefinitionId: 'c39dc548-69ef-453b-9770-22959cdc27b1',
  shortCode: 'BWTU',
  label: 'Enforcement warrant with bail (undated)',
  category: 'F'
});
const TEXT = parsed({
  resultDefinitionId: 'a1b2c3d4-0000-4000-8000-000000000003',
  shortCode: 'TEXT',
  label: 'Text',
  category: 'A',
  nonStandaloneAncillaryResult: true
});
const ACNOTE = parsed({
  resultDefinitionId: 'a1b2c3d4-0000-4000-8000-000000000004',
  shortCode: 'ACNOTE',
  label: 'Account note',
  resultLevel: 'D',
  category: 'A',
  autoPopulateBooleanResult: 'a1b2c3d4-0000-4000-8000-000000000005'
});

describe('bulk result template helper', () => {
  describe('toTemplatePrompt', () => {
    it('should copy only the contract properties', () => {
      const shareable = {
        id: 'p1',
        promptRef: 'ref',
        label: 'Label',
        fixedListCode: 'CODE',
        value: 'v',
        welshValue: 'w'
      } as ShareableResultPrompt;

      expect(toTemplatePrompt(shareable)).toStrictEqual({
        id: 'p1',
        promptRef: 'ref',
        label: 'Label',
        value: 'v',
        welshValue: 'w'
      });
    });

    it('should leave out welshValue when the prompt has none', () => {
      expect(
        Object.keys(toTemplatePrompt({ id: 'p1', promptRef: 'ref', label: 'Label', value: 'v' }))
      ).toEqual(['id', 'promptRef', 'label', 'value']);
    });
  });

  describe('toTemplateResultLine', () => {
    it('should build a WDN line with its reason prompt', () => {
      expect(
        toTemplateResultLine(
          WDN,
          [prompt('TXT', 'reasonForWithdrawingWarrant', 'Paid in full')],
          'line-1'
        )
      ).toStrictEqual({
        lineId: 'line-1',
        resultDefinitionId: '9cf32c02-3851-4c3b-83c3-f0861cf00a01',
        shortCode: 'WDN',
        resultLabel: 'Enforcement warrant withdrawn',
        level: 'OFFENCE',
        category: 'F',
        nonStandaloneAncillaryResult: false,
        prompts: [
          {
            id: 'reasonForWithdrawingWarrant-id',
            promptRef: 'reasonForWithdrawingWarrant',
            label: 'reasonForWithdrawingWarrant label',
            value: 'Paid in full'
          }
        ]
      });
    });

    it('should build an NBWT line with its courthouse, courtroom and reasons', () => {
      const line = toTemplateResultLine(
        NBWT,
        [
          prompt('FIXL', 'courthouse', 'Lavender Hill Magistrates Court'),
          prompt('HCROOM', 'courtroom', 'Courtroom 01'),
          prompt('TXT', 'reasons', 'Failed to pay')
        ],
        'line-1'
      );

      expect(line).toStrictEqual({
        lineId: 'line-1',
        resultDefinitionId: '3f68a99b-0000-4000-8000-000000000001',
        shortCode: 'NBWT',
        resultLabel: 'Enforcement warrant without bail',
        level: 'OFFENCE',
        category: 'F',
        prompts: [
          {
            id: 'courthouse-id',
            promptRef: 'courthouse',
            label: 'courthouse label',
            value: 'Lavender Hill Magistrates Court'
          },
          {
            id: 'courtroom-id',
            promptRef: 'courtroom',
            label: 'courtroom label',
            value: 'Courtroom 01'
          },
          { id: 'reasons-id', promptRef: 'reasons', label: 'reasons label', value: 'Failed to pay' }
        ]
      });
    });

    it('should build a BWTD line with the date and time of hearing as entered', () => {
      const line = toTemplateResultLine(
        BWTD,
        [
          prompt('FIXL', 'courthouse', 'Lavender Hill Magistrates Court'),
          prompt('DATE', 'dateOfHearing', '2027-01-15'),
          prompt('TIME', 'timeOfHearing', '10:00'),
          prompt('HCROOM', 'courtroom', 'Courtroom 02')
        ],
        'line-1'
      );

      expect(line.level).toBe('OFFENCE');
      expect(line.category).toBe('F');
      expect(line.prompts.map(({ promptRef, value }) => [promptRef, value])).toEqual([
        ['courthouse', 'Lavender Hill Magistrates Court'],
        ['dateOfHearing', '2027-01-15'],
        ['timeOfHearing', '10:00'],
        ['courtroom', 'Courtroom 02']
      ]);
    });

    it('should build a BWTU line with the chosen bail direction unwrapped and the enforcer code', () => {
      const line = toTemplateResultLine(
        BWTU,
        [
          prompt('FIXL', 'courthouse', 'Lavender Hill Magistrates Court'),
          prompt(
            'ONEOF',
            'bailDirection',
            prompt('FIXL', 'bailDirectionToAppear', 'Appear at the next available court', {
              welshValue: 'Ymddangos'
            })
          ),
          prompt('TXT', 'enforcerCode', 'ENF123')
        ],
        'line-1'
      );

      expect(line.resultDefinitionId).toBe('c39dc548-69ef-453b-9770-22959cdc27b1');
      expect(line.prompts).toStrictEqual([
        {
          id: 'courthouse-id',
          promptRef: 'courthouse',
          label: 'courthouse label',
          value: 'Lavender Hill Magistrates Court'
        },
        {
          id: 'bailDirectionToAppear-id',
          promptRef: 'bailDirectionToAppear',
          label: 'bailDirectionToAppear label',
          value: 'Appear at the next available court',
          welshValue: 'Ymddangos'
        },
        {
          id: 'enforcerCode-id',
          promptRef: 'enforcerCode',
          label: 'enforcerCode label',
          value: 'ENF123'
        }
      ]);
    });

    it('should build a TEXT line as a non-standalone ancillary result with a Welsh value', () => {
      const line = toTemplateResultLine(
        TEXT,
        [prompt('TXT', 'text', 'Account referred', { welshValue: 'Cyfrif wedi ei atgyfeirio' })],
        'line-1'
      );

      expect(line).toStrictEqual({
        lineId: 'line-1',
        resultDefinitionId: 'a1b2c3d4-0000-4000-8000-000000000003',
        shortCode: 'TEXT',
        resultLabel: 'Text',
        level: 'OFFENCE',
        category: 'A',
        nonStandaloneAncillaryResult: true,
        prompts: [
          {
            id: 'text-id',
            promptRef: 'text',
            label: 'text label',
            value: 'Account referred',
            welshValue: 'Cyfrif wedi ei atgyfeirio'
          }
        ]
      });
    });

    it('should build an ACNOTE-like line at defendant level with its auto-populated result', () => {
      const line = toTemplateResultLine(ACNOTE, [prompt('TXT', 'note', 'Note')], 'line-1');

      expect(line.level).toBe('DEFENDANT');
      expect(line.category).toBe('A');
      expect(line.autoPopulateBooleanResult).toBe('a1b2c3d4-0000-4000-8000-000000000005');
      expect('nonStandaloneAncillaryResult' in line).toBe(false);
    });

    it('should send a case level result as CASE', () => {
      expect(toTemplateResultLine({ ...TEXT, resultLevel: 'C' }, [], 'line-1').level).toBe('CASE');
    });

    it('should flatten an address prompt into its parts', () => {
      const line = toTemplateResultLine(
        NBWT,
        [
          prompt('ADDRESS', 'enforcerAddress', [
            prompt('TXT', 'enforcerAddressAddressLine1', '1 High Street'),
            prompt('TXT', 'enforcerAddressPostCode', 'SW1A 1AA')
          ])
        ],
        'line-1'
      );

      expect(line.prompts).toStrictEqual([
        {
          id: 'enforcerAddressAddressLine1-id',
          promptRef: 'enforcerAddressAddressLine1',
          label: 'enforcerAddressAddressLine1 label',
          value: '1 High Street'
        },
        {
          id: 'enforcerAddressPostCode-id',
          promptRef: 'enforcerAddressPostCode',
          label: 'enforcerAddressPostCode label',
          value: 'SW1A 1AA'
        }
      ]);
    });

    it('should serialise prompt values by type as a single-hearing share does', () => {
      const line = toTemplateResultLine(
        NBWT,
        [
          prompt('BOOLEAN', 'flag', true),
          prompt('CURR', 'amount', '12.5'),
          prompt('FIXLM', 'choices', ['A', 'B']),
          prompt('INT', 'count', 3)
        ],
        'line-1'
      );

      expect(line.prompts.map(({ value }) => value)).toEqual(['true', '12.50', 'A###B', '3']);
    });

    it('should send an empty prompt list for a result without prompts', () => {
      expect(toTemplateResultLine(NBWT, [], 'line-1').prompts).toEqual([]);
    });

    it('should send no property the contract does not declare', () => {
      const line = toTemplateResultLine(
        { ...BWTU, nonStandaloneAncillaryResult: false, autoPopulateBooleanResult: 'auto-id' },
        [
          prompt('TXT', 'enforcerCode', 'ENF123', { welshLabel: 'Cod', welshValue: 'ENF' }),
          prompt('ONEOF', 'bailDirection', prompt('FIXL', 'bail', 'Appear')),
          prompt('NAMEADDRESS', 'name', [prompt('TXT', 'nameOrganisationName', 'Org')])
        ],
        'line-1'
      );
      const sent = JSON.parse(JSON.stringify(line)) as TemplateResultLine;

      Object.keys(sent).forEach(key => expect(TEMPLATE_RESULT_LINE_PROPERTIES).toContain(key));
      sent.prompts.forEach(sentPrompt =>
        Object.keys(sentPrompt).forEach(key => expect(TEMPLATE_PROMPT_PROPERTIES).toContain(key))
      );
      expect(Object.keys(sent).sort()).toEqual(
        [
          'autoPopulateBooleanResult',
          'category',
          'level',
          'lineId',
          'nonStandaloneAncillaryResult',
          'prompts',
          'resultDefinitionId',
          'resultLabel',
          'shortCode'
        ].sort()
      );
      expect(sent.prompts).toHaveLength(3);
    });
  });

  describe('toTemplateResultLines', () => {
    const results = [
      entry('r1', WDN, [prompt('TXT', 'reason', 'Paid')]),
      entry('r2', NBWT, [prompt('FIXL', 'courthouse', 'Lavender Hill')]),
      entry('r3', BWTD, [prompt('DATE', 'dateOfHearing', '2027-01-15')]),
      entry('r4', BWTU, [prompt('TXT', 'enforcerCode', 'ENF123')]),
      entry('r5', TEXT, [prompt('TXT', 'text', 'Note')]),
      entry('r6', ACNOTE, [prompt('TXT', 'note', 'Note')])
    ];

    it('should build one line for each saved result, in the order they were added', () => {
      const lines = toTemplateResultLines(results);

      expect(lines.map(({ shortCode }) => shortCode)).toEqual([
        'WDN',
        'NBWT',
        'BWTD',
        'BWTU',
        'TEXT',
        'ACNOTE'
      ]);
    });

    it("should use each result's own id as its lineId and send no child lines", () => {
      const lines = toTemplateResultLines(results);

      expect(lines.map(({ lineId }) => lineId)).toEqual(results.map(({ id }) => id));
      lines.forEach(line => expect('childLineIds' in line).toBe(false));
    });

    it('should build the same template each time for the same results', () => {
      expect(toTemplateResultLines(results)).toStrictEqual(toTemplateResultLines(results));
    });

    it('should leave out a result that is not saved or has no parsed definition', () => {
      const lines = toTemplateResultLines([
        entry('r1', WDN, [], 'unsaved'),
        entry('r2', null, [], 'failed'),
        entry('r3', null, [], 'loading'),
        entry('r4', null, [], 'saved'),
        entry('r5', NBWT, [])
      ]);

      expect(lines.map(({ lineId, shortCode }) => [lineId, shortCode])).toEqual([['r5', 'NBWT']]);
    });

    it('should build an empty template when there are no results', () => {
      expect(toTemplateResultLines([])).toEqual([]);
      expect(toTemplateResultLines(undefined as unknown as BulkResultEntry[])).toEqual([]);
    });
  });
});
