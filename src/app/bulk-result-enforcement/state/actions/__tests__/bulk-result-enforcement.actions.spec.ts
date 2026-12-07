import { BulkResultEnforcementActions } from '../index';

describe('BulkResultEnforcementActions', () => {
  it('should create setHearingsSelection action', () => {
    const action = BulkResultEnforcementActions.setHearingsSelection({
      hearingIds: ['1'],
      selected: true
    });
    expect(action.hearingIds).toEqual(['1']);
    expect(action.selected).toBe(true);
  });
});
