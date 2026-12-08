import { RotaBusinessType } from '@cpp/reference-data';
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

  it('should create loadBulkResultEnforcementBusinessTypesSuccess action', () => {
    const businessTypes = [{ typeCode: 'TRI', typeDescription: 'Trial' }] as RotaBusinessType[];

    const action = BulkResultEnforcementActions.loadBulkResultEnforcementBusinessTypesSuccess({
      businessTypes
    });

    expect(action.businessTypes).toEqual(businessTypes);
  });
});
