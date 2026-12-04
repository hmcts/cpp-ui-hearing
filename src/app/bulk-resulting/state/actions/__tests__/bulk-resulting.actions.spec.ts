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
