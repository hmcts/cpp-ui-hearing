import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { ResultSelectedHearingsContainer } from '../result-selected-hearings.container';
import { BulkResultingActions, BulkResultingFeatureState } from '../../state';
import { BulkResultingHearing, BulkResultingState } from '../../model';

const hearing = {
  id: '1',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  failedToShare: false,
  defendantName: 'Alan TESTENFONE',
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court']
} as BulkResultingHearing;

describe('ResultSelectedHearingsContainer', () => {
  let component: ResultSelectedHearingsContainer;
  let fixture: ComponentFixture<ResultSelectedHearingsContainer>;
  let navigate: jest.Mock;

  const buildState = (overrides: Partial<BulkResultingState>) => {
    const hearings = overrides.hearings ?? [];
    return {
      bulkResulting: {
        filterOptions: { courtSession: 'ANY' },
        hearings,
        hearingsById: hearings.reduce<Record<string, BulkResultingHearing>>((byId, h) => {
          byId[h.id] = h;
          return byId;
        }, {}),
        selectedHearingIds: [],
        hasSearched: false,
        ...overrides
      }
    } as unknown as BulkResultingFeatureState;
  };

  const setup = (initialState: BulkResultingFeatureState) => {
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
        key: `${hearing.hearingDate}|${hearing.courtRoomId}|0`,
        hearingDate: hearing.hearingDate,
        courtRoomName: hearing.courtRoomName,
        failedToShare: false,
        hearings: [hearing]
      }
    ]);
  }));

  it('should give one section per courtroom whatever order the hearings were selected in', waitForAsync(() => {
    const room2 = { ...hearing, id: '2', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' };
    const room1Again = { ...hearing, id: '3' };
    const failedA = { ...hearing, id: '4', failedToShare: true };
    const failedB = { ...room2, id: '5', failedToShare: true };
    setup(
      buildState({
        hearings: [hearing, room2, room1Again, failedA, failedB],
        selectedHearingIds: ['1', '4', '2', '5', '3']
      })
    );

    let sections: { failedToShare: boolean; courtRoomName?: string; hearings: { id: string }[] }[] =
      [];
    component.vm$.subscribe(vm => (sections = vm.sections));

    expect(
      sections.map(section => ({
        failed: section.failedToShare,
        room: section.courtRoomName,
        ids: section.hearings.map(h => h.id)
      }))
    ).toEqual([
      { failed: true, room: 'Courtroom 1', ids: ['4', '5'] },
      { failed: false, room: 'Courtroom 1', ids: ['1', '3'] },
      { failed: false, room: 'Courtroom 2', ids: ['2'] }
    ]);
  }));

  it('should dispatch setHearingsSelection with selected false when removing a hearing', waitForAsync(() => {
    setup(buildState({ hearings: [hearing], selectedHearingIds: ['1'] }));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onRemoveHearing('1');

    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
    );
  }));

  it('should navigate back when the back link is used', waitForAsync(() => {
    setup(buildState({}));

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));
});
