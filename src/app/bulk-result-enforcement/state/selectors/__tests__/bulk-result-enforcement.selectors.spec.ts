import { RotaBusinessType, RotaBusinessTypeCode } from '@cpp/reference-data';
import {
  getBulkResultEnforcementBusinessTypeDescriptionsByCode,
  getBulkResultEnforcementBusinessTypeOptions,
  getBulkResultEnforcementBusinessTypes,
  getHearingsWithBusinessTypeDescription,
  getSelectedHearingIds,
  getSelectedHearings,
  getSelectedHearingsWithBusinessTypeDescription,
  getBulkResultEnforcementVM,
  getHasSearched
} from '../bulk-result-enforcement.selectors';
import { BulkResultEnforcementFeatureState } from '../../bulk-result-enforcement.state';
import { BulkResultEnforcementHearing, BulkResultEnforcementState } from '../../../model';

function buildBusinessType(
  typeCode: string,
  typeDescription: string,
  seqNum: number
): RotaBusinessType {
  return {
    id: typeCode,
    typeCode: typeCode as RotaBusinessTypeCode,
    typeDescription,
    seqNum,
    slot: false,
    duration: false
  };
}

describe('bulkResultEnforcementSelectors', () => {
  const hearing = {
    id: '1',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1'
  } as BulkResultEnforcementHearing;

  const buildState = (overrides: Partial<BulkResultEnforcementState> = {}) =>
    ({
      bulkResultEnforcement: {
        filterOptions: {},
        hearings: [hearing],
        hearingsById: { '1': hearing },
        totalPages: 0,
        totalMatched: 237,
        selectedHearingIds: ['1'],
        hasSearched: true,
        businessTypes: [],
        ...overrides
      }
    } as BulkResultEnforcementFeatureState);

  const state = buildState();

  it('should get selectedHearingIds', () => {
    expect(getSelectedHearingIds(state)).toEqual(['1']);
  });

  it('should get selected hearings from the hearings cache, even for hearings not on the current page', () => {
    const otherPageHearing = {
      id: '2',
      hearingDate: '2024-08-14',
      courtRoomId: 'room-2',
      courtRoomName: 'Courtroom 2'
    } as BulkResultEnforcementHearing;

    const multiPageState = buildState({
      hearings: [otherPageHearing],
      hearingsById: { '1': hearing, '2': otherPageHearing },
      selectedHearingIds: ['1', '2']
    });

    expect(getSelectedHearings(multiPageState)).toEqual([hearing, otherPageHearing]);
  });

  it('should get hasSearched', () => {
    expect(getHasSearched(state)).toBe(true);
  });

  it('should group hearings into sections for the view model', () => {
    const vm = getBulkResultEnforcementVM(state);
    expect(vm.totalNumber).toBe(1);
    expect(vm.totalMatched).toBe(237);
    expect(vm.hasSearched).toBe(true);
    expect(vm.sections).toEqual([
      {
        key: '2024-08-13|room-1',
        hearingDate: '2024-08-13',
        courtRoomName: 'Courtroom 1',
        judiciary: undefined,
        hearings: [hearing]
      }
    ]);
  });

  it('should report an empty, unsearched view model when there is no bulk resulting state', () => {
    const vm = getBulkResultEnforcementVM({} as BulkResultEnforcementFeatureState);
    expect(vm.totalNumber).toBe(0);
    expect(vm.hasSearched).toBe(false);
  });

  it('should get businessTypes', () => {
    const businessType = {
      typeCode: 'TRI',
      typeDescription: 'Trial',
      seqNum: 1
    } as RotaBusinessType;

    const businessTypesState = buildState({ businessTypes: [businessType] });

    expect(getBulkResultEnforcementBusinessTypes(businessTypesState)).toEqual([businessType]);
  });

  it('should map businessTypes to select options ordered by seqNum', () => {
    const businessTypesState = buildState({
      businessTypes: [
        buildBusinessType('TRI', 'Trial', 2),
        buildBusinessType('ADM', 'Adjournment', 1)
      ]
    });

    expect(getBulkResultEnforcementBusinessTypeOptions(businessTypesState)).toEqual([
      { value: 'ADM', label: 'Adjournment' },
      { value: 'TRI', label: 'Trial' }
    ]);
  });

  it('should map businessTypes to a code/description lookup', () => {
    const businessTypesState = buildState({
      businessTypes: [buildBusinessType('ENF', 'Enforcement', 1)]
    });

    expect(getBulkResultEnforcementBusinessTypeDescriptionsByCode(businessTypesState)).toEqual({
      ENF: 'Enforcement'
    });
  });

  it('should resolve the business type description on each hearing when known', () => {
    const enfHearing = { ...hearing, id: '2', businessType: 'ENF' } as BulkResultEnforcementHearing;
    const unknownCodeHearing = {
      ...hearing,
      id: '3',
      businessType: 'UNKNOWN'
    } as BulkResultEnforcementHearing;

    const businessTypesState = buildState({
      hearings: [enfHearing, unknownCodeHearing],
      businessTypes: [buildBusinessType('ENF', 'Enforcement', 1)]
    });

    expect(getHearingsWithBusinessTypeDescription(businessTypesState)).toEqual([
      { ...enfHearing, businessType: 'Enforcement' },
      { ...unknownCodeHearing, businessType: 'UNKNOWN' }
    ]);
  });

  it('should show the business type description, not the code, in the view model sections', () => {
    const enfHearing = { ...hearing, businessType: 'ENF' } as BulkResultEnforcementHearing;

    const businessTypesState = buildState({
      hearings: [enfHearing],
      businessTypes: [buildBusinessType('ENF', 'Enforcement', 1)]
    });

    const vm = getBulkResultEnforcementVM(businessTypesState);

    expect(vm.sections[0].hearings[0].businessType).toBe('Enforcement');
  });

  it('should resolve the business type description on selected hearings', () => {
    const enfHearing = {
      ...hearing,
      businessType: 'ENF'
    } as BulkResultEnforcementHearing;

    const selectedState = buildState({
      hearingsById: { '1': enfHearing },
      selectedHearingIds: ['1'],
      businessTypes: [buildBusinessType('ENF', 'Enforcement', 1)]
    });

    expect(getSelectedHearingsWithBusinessTypeDescription(selectedState)).toEqual([
      { ...enfHearing, businessType: 'Enforcement' }
    ]);
  });
});
