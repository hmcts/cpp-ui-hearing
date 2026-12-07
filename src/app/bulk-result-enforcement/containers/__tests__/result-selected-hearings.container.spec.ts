import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ResultSelectedHearingsContainer } from '../result-selected-hearings.container';
import { BulkResultEnforcementActions, BulkResultEnforcementFeatureState } from '../../state';
import { BulkResultEnforcementHearing, BulkResultEnforcementState } from '../../model';

const hearing = {
  id: '1',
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

  const buildState = (overrides: Partial<BulkResultEnforcementState>) => {
    const hearings = overrides.hearings ?? [];
    return {
      bulkResultEnforcement: {
        filterOptions: { courtSession: 'ANY' },
        hearings,
        hearingsById: hearings.reduce<Record<string, BulkResultEnforcementHearing>>((byId, h) => {
          byId[h.id] = h;
          return byId;
        }, {}),
        selectedHearingIds: [],
        hasSearched: false,
        ...overrides
      }
    } as unknown as BulkResultEnforcementFeatureState;
  };

  const setup = (initialState: BulkResultEnforcementFeatureState) => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [ResultSelectedHearingsContainer],
      providers: [
        provideMockStore({ initialState }),
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultSelectedHearingsContainer);
    TestBed.inject(MockStore);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup(buildState({}));
    expect(component).toBeTruthy();
  }));

  it('should show only the hearings that are selected, grouped into sections', waitForAsync(() => {
    setup(
      buildState({
        hearings: [hearing, { ...hearing, id: '2' }],
        selectedHearingIds: ['1']
      })
    );

    let sections: unknown[] = [];
    component.vm$.subscribe(vm => (sections = vm.sections));

    expect(sections).toEqual([
      {
        key: `${hearing.hearingDate}|${hearing.courtRoomId}`,
        hearingDate: hearing.hearingDate,
        courtRoomName: hearing.courtRoomName,
        judiciary: hearing.judiciary,
        hearings: [hearing]
      }
    ]);
  }));

  it('should dispatch setHearingsSelection with selected false when removing a hearing', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onRemoveHearing('1');

    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup(buildState({}));

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));
});
