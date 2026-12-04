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

  it('should create parseActionCode action', () => {
    const action = BulkResultingActions.parseActionCode({ actionCode: 'NBWT' });
    expect(action.actionCode).toBe('NBWT');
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
