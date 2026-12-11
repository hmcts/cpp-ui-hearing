import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { AppConfigService } from '../../../config';
import { ResultSelectedHearingsContainer } from '../result-selected-hearings.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementHearing, BulkResultEnforcementHearingGroup } from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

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

const hearing = {
  id: '1',
  caseId: '',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  hearingType: 'First hearing',
  defendantName: 'Alan TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court']
} as BulkResultEnforcementHearing;

describe('ResultSelectedHearingsContainer', () => {
  let component: ResultSelectedHearingsContainer;
  let fixture: ComponentFixture<ResultSelectedHearingsContainer>;
  let navigate: jest.Mock;
  let getHearings: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    getHearings = jest
      .fn()
      .mockReturnValue(of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 }));

    TestBed.configureTestingModule({
      imports: [ResultSelectedHearingsContainer],
      providers: [
        BulkResultEnforcementStore,
        { provide: BulkResultEnforcementService, useValue: { getHearings } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: AppConfigService, useValue: { bulkResultEnforcementMaxSelection: 100 } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultSelectedHearingsContainer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup();
    expect(component).toBeTruthy();
  }));

  it('should show only the hearings that are selected, grouped into sections', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({
        groups: toGroups([hearing, { ...hearing, id: '2' }]),
        totalPages: 1,
        totalMatched: 2,
        inFlightCount: 0
      })
    );
    component.store.search({ filterOptions: {} });
    component.store.setHearingsSelection(['1'], true);
    fixture.detectChanges();

    expect(component.sections()).toEqual([
      {
        key: `${hearing.hearingDate}|${hearing.courtRoomId}`,
        hearingDate: hearing.hearingDate,
        courtRoomName: hearing.courtRoomName,
        judiciary: hearing.judiciary,
        failedToShare: false,
        hearings: [hearing]
      }
    ]);
  }));

  it('should dispatch setHearingsSelection with selected false when removing a hearing', waitForAsync(() => {
    setup();
    getHearings.mockReturnValue(
      of({ groups: toGroups([hearing]), totalPages: 1, totalMatched: 1, inFlightCount: 0 })
    );
    component.store.search({ filterOptions: {} });
    component.store.setHearingsSelection(['1'], true);

    component.onRemoveHearing('1');

    expect(component.store.selectedHearingIds()).toEqual([]);
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));
});
