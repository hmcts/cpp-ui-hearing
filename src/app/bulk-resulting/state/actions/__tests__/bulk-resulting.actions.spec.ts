import { BulkResultingActions } from '../index';

describe('BulkResultingActions', () => {
  it('should create setHearingsSelection action', () => {
    const action = BulkResultingActions.setHearingsSelection({
      hearingIds: ['1'],
      selected: true
    });
    expect(action.hearingIds).toEqual(['1']);
    expect(action.selected).toBe(true);
  });

  it('should create addBulkResult action with the result and the ordered date', () => {
    const resultDefinition = { id: 'def-1', shortCode: 'NBWT', label: 'Warrant' };
    const action = BulkResultingActions.addBulkResult({
      resultId: 'r1',
      resultDefinition,
      orderedDate: '2024-08-13'
    });
    expect(action.resultDefinition).toEqual(resultDefinition);
    expect(action.orderedDate).toBe('2024-08-13');
  });
});

describe('BulkResultingActions search outcome', () => {
  it('should create searchBulkResultingFailure with the error', () => {
    const action = BulkResultingActions.searchBulkResultingFailure({
      error: { status: 422, code: 'TOO_MANY_RESULTS' }
    });
    expect(action.error).toEqual({ status: 422, code: 'TOO_MANY_RESULTS' });
  });

  it('should create resetBulkResulting', () => {
    expect(BulkResultingActions.resetBulkResulting().type).toBe('[Bulk Resulting] Reset');
  });
});
