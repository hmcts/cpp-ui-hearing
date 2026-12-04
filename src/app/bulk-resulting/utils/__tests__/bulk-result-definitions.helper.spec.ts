import { ResolvedParsedResult } from '../../../results/results.interfaces';
import {
  BULK_RESULT_ERROR_MESSAGES,
  filterBulkResultDefinitions,
  hasCategory,
  hasResultDefinitionGroup,
  isOfferedInBulk,
  toBulkResultDefinitions,
  toBulkResultDefinitionTitle,
  toParsedResultError
} from '../bulk-result-definitions.helper';

describe('bulk result definitions helper', () => {
  describe('hasResultDefinitionGroup', () => {
    it.each([
      ['BulkResulting', true],
      ['Enforcement,BulkResulting', true],
      ['Enforcement, BulkResulting', true],
      [' bulkresulting ', true],
      ['Enforcement', false],
      ['NotBulkResulting', false],
      ['BulkResultingExtra,Enforcement', false],
      ['', false],
      [undefined, false],
      [null, false]
    ])('should match %p as %p', (group, expected) => {
      expect(hasResultDefinitionGroup(group, 'BulkResulting')).toBe(expected);
    });
  });

  describe('isOfferedInBulk', () => {
    it('should offer a result in the BulkResulting group', () => {
      expect(
        isOfferedInBulk({
          id: '1',
          shortCode: 'NBWT',
          label: 'Warrant',
          resultDefinitionGroup: 'Enforcement,BulkResulting'
        })
      ).toBe(true);
    });

    it('should not offer AECB, whose slot booking is not built (CRA-416)', () => {
      expect(
        isOfferedInBulk({
          id: '1',
          shortCode: 'AECB',
          label: 'Adjournment (bulk enforcement case)',
          resultDefinitionGroup: 'Enforcement,BulkResulting'
        })
      ).toBe(false);
    });

    it('should not offer a result without a group', () => {
      expect(isOfferedInBulk({ id: '1', shortCode: 'TEXT', label: 'Text' })).toBe(false);
    });
  });

  it('should map the response into the results offered, sorted by label', () => {
    expect(
      toBulkResultDefinitions({
        resultDefinitions: [
          {
            id: '2',
            shortCode: 'WDN',
            label: 'Warrant withdrawn',
            resultDefinitionGroup: 'BulkResulting'
          },
          {
            id: '1',
            shortCode: 'ACNOTE',
            label: 'Accounts note',
            resultDefinitionGroup: 'BulkResulting'
          },
          { id: '3', shortCode: 'ORD', label: 'Order', resultDefinitionGroup: 'Enforcement' }
        ]
      })
    ).toEqual([
      { id: '1', shortCode: 'ACNOTE', label: 'Accounts note' },
      { id: '2', shortCode: 'WDN', label: 'Warrant withdrawn' }
    ]);
    expect(toBulkResultDefinitions(null)).toEqual([]);
  });

  describe('filterBulkResultDefinitions', () => {
    const definitions = [
      { id: '1', shortCode: 'NBWT', label: 'Warrant not backed for bail' },
      { id: '2', shortCode: 'TEXT', label: 'Text' }
    ];

    it('should match the short code or the label, ignoring case', () => {
      expect(filterBulkResultDefinitions(definitions, 'nbw')).toEqual([definitions[0]]);
      expect(filterBulkResultDefinitions(definitions, 'BAIL')).toEqual([definitions[0]]);
      expect(filterBulkResultDefinitions(definitions, 'tex')).toEqual([definitions[1]]);
    });

    it('should list every result when nothing is typed', () => {
      expect(filterBulkResultDefinitions(definitions, ' ')).toEqual(definitions);
    });
  });

  it('should title a result with its label and short code', () => {
    expect(toBulkResultDefinitionTitle({ id: '1', shortCode: 'TEXT', label: 'Text' })).toBe(
      'Text (TEXT)'
    );
  });

  describe('toParsedResultError', () => {
    const parsed = {
      resultDefinitionId: '1',
      shortCode: 'NBWT',
      label: 'Warrant',
      category: 'F',
      promptChoices: []
    } as unknown as ResolvedParsedResult;

    it('should accept a result without child results', () => {
      expect(toParsedResultError(parsed)).toBeNull();
    });

    it('should accept a result whose child results are all optional', () => {
      expect(
        toParsedResultError({
          ...parsed,
          childResultDefinitions: [
            {
              code: 'c',
              shortCode: 'X',
              label: 'X',
              ruleType: 'optional',
              excludedFromResults: false
            }
          ]
        })
      ).toBeNull();
    });

    it.each(['mandatory', 'oneOf', 'atleastOneOf'] as const)(
      'should refuse a result with a %s child result',
      ruleType => {
        expect(
          toParsedResultError({
            ...parsed,
            childResultDefinitions: [
              {
                code: 'c',
                shortCode: 'NHMC',
                label: 'Next hearing',
                ruleType,
                excludedFromResults: false
              }
            ]
          })
        ).toBe(BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT);
      }
    );

    it('should refuse a result that needs a yes/no decision with child results', () => {
      expect(toParsedResultError({ ...parsed, conditionalMandatory: true })).toBe(
        BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
      );
    });

    it('should refuse a result excluded from results', () => {
      expect(toParsedResultError({ ...parsed, excludedFromResults: true })).toBe(
        BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
      );
    });

    it('should refuse AECB however it is reached', () => {
      expect(toParsedResultError({ ...parsed, shortCode: 'aecb' })).toBe(
        BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
      );
    });

    it.each([
      ['no category', undefined],
      ['an empty category', ''],
      ['a blank category', ' ']
    ])('should refuse a result with %s, which the template must send', (_, category) => {
      expect(toParsedResultError({ ...parsed, category } as ResolvedParsedResult)).toBe(
        BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT
      );
    });

    it('should refuse a short code reference data does not resolve', () => {
      expect(toParsedResultError({ originalText: 'XX', unresolvedParts: [] } as never)).toBe(
        BULK_RESULT_ERROR_MESSAGES.NOT_FOUND
      );
      expect(toParsedResultError(null)).toBe(BULK_RESULT_ERROR_MESSAGES.NOT_FOUND);
    });
  });

  describe('hasCategory', () => {
    const parsed = { resultDefinitionId: '1', shortCode: 'NBWT' } as ResolvedParsedResult;

    it('should hold for a result with a category', () => {
      expect(hasCategory({ ...parsed, category: 'F' } as ResolvedParsedResult)).toBe(true);
    });

    it.each([undefined, null, '', '  '])('should not hold for a category of %p', category => {
      expect(hasCategory({ ...parsed, category } as unknown as ResolvedParsedResult)).toBe(false);
    });
  });
});
