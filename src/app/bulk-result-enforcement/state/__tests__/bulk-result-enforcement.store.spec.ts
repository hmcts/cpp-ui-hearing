import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { RotaBusinessType, RotaBusinessTypeCode } from '@cpp/reference-data';
import { AppConfigService } from '../../../config';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { BulkResultEnforcementHearing, BulkResultEnforcementHearingGroup } from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { BulkResultEnforcementStore } from '../bulk-result-enforcement.store';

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

function toGroups(hearings: BulkResultEnforcementHearing[]): BulkResultEnforcementHearingGroup[] {
  return hearings.map(hearing => ({
    courtRoomId: hearing.courtRoomId,
    courtRoomName: hearing.courtRoomName,
    hearingDate: hearing.hearingDate,
    hearings: [
      {
        hearingId: hearing.id,
        cases: [{ caseId: hearing.caseId }],
        hearingType: hearing.hearingType,
        businessType: hearing.businessType,
        defendantName: hearing.defendantName,
        firstName: hearing.firstName,
        lastName: hearing.lastName,
        organisationName: hearing.organisationName,
        dateOfBirth: hearing.dateOfBirth,
        accountNumber: hearing.accountNumber,
        urn: hearing.urn,
        offenceTitles: hearing.offences,
        failedToShare: hearing.failedToShare
      }
    ]
  }));
}

describe('BulkResultEnforcementStore', () => {
  type TestStore = InstanceType<typeof BulkResultEnforcementStore>;
  let store: TestStore;
  let bulkResultEnforcementService: jest.Mocked<
    Pick<BulkResultEnforcementService, 'getHearings' | 'getBusinessTypes'>
  >;

  const hearing = {
    id: '1',
    caseId: '',
    hearingDate: '2024-08-13',
    courtRoomId: 'room-1',
    courtRoomName: 'Courtroom 1',
    businessType: 'ENF'
  } as BulkResultEnforcementHearing;

  beforeEach(() => {
    bulkResultEnforcementService = {
      getHearings: jest.fn(),
      getBusinessTypes: jest.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        { provide: AppConfigService, useValue: { bulkResultEnforcementMaxSelection: 100 } },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } },
        BulkResultEnforcementStore
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(BulkResultEnforcementStore);
  });

  it('should report an empty, unsearched view model before a search is performed', () => {
    expect(store.vm().totalNumber).toBe(0);
    expect(store.vm().hasSearched).toBe(false);
  });

  it('should group hearings into sections for the view model', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 237, inFlightCount: 0 })
    );

    store.search({ filterOptions: {} });

    const vm = store.vm();
    expect(vm.totalNumber).toBe(1);
    expect(vm.totalMatched).toBe(237);
    expect(vm.hasSearched).toBe(true);
    expect(vm.inFlightCount).toBe(0);
    expect(vm.sections).toEqual([
      {
        key: '2024-08-13|room-1',
        hearingDate: '2024-08-13',
        courtRoomName: 'Courtroom 1',
        judiciary: undefined,
        failedToShare: false,
        hearings: [{ ...hearing, businessType: 'ENF' }]
      }
    ]);
  });

  it('should use the backend-provided displayedCount for totalNumber when present', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({
        groups: toGroups([hearing]),
        totalPages: 1,
        totalMatched: 237,
        displayedCount: 100,
        inFlightCount: 0
      })
    );

    store.search({ filterOptions: {} });

    expect(store.vm().totalNumber).toBe(100);
  });

  it('should report the number of cases currently being shared in the view model', () => {
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 3 })
    );

    store.search({ filterOptions: {} });

    expect(store.vm().inFlightCount).toBe(3);
  });

  it('should show the business type description, not the code, in the view model sections once business types are loaded', () => {
    bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
      of([buildBusinessType('ENF', 'Enforcement', 1)])
    );
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );

    store.loadBusinessTypes().subscribe();
    store.search({ filterOptions: {} });

    expect(store.vm().sections[0].hearings[0].businessType).toBe('Enforcement');
  });

  it('should resolve the business type description on selected hearings', () => {
    bulkResultEnforcementService.getBusinessTypes.mockReturnValue(
      of([buildBusinessType('ENF', 'Enforcement', 1)])
    );
    bulkResultEnforcementService.getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );

    store.loadBusinessTypes().subscribe();
    store.search({ filterOptions: {} });
    store.setHearingsSelection(['1'], true);

    expect(store.selectedHearingsWithBusinessTypeDescription()).toEqual([
      { ...hearing, businessType: 'Enforcement' }
    ]);
  });
});
