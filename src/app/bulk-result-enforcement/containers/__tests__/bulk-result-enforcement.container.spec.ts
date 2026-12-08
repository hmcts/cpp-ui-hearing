import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { SelectOption } from '@cpp/pdk';
import { AppConfigService } from '../../../config';
import { BulkResultEnforcementContainer } from '../bulk-result-enforcement.container';
import {
  BulkResultEnforcementFiltersComponent,
  BulkResultEnforcementTableComponent
} from '../../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../../components/bulk-result-enforcement-table/bulk-result-enforcement-table.component';
import { BulkResultEnforcementActions, BulkResultEnforcementFeatureState } from '../../state';
import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementFilters,
  BulkResultEnforcementHearing,
  BulkResultEnforcementState
} from '../../model';

@Component({ selector: 'bulk-result-enforcement-filters', template: '' })
class MockBulkResultEnforcementFiltersComponent {
  @Input() initialValues: BulkResultEnforcementFilters | null;
  @Input() businessTypeOptions: SelectOption<string>[] = [];
  @Output() submitForm = new EventEmitter<BulkResultEnforcementFilters>();
}

@Component({ selector: 'bulk-result-enforcement-table', template: '' })
class MockBulkResultEnforcementTableComponent {
  @Input() sections: BulkResultEnforcementCourtRoomSection[] = [];
  @Input() selectedHearingIds: string[] = [];
  @Input() allSelected: boolean | null;
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() totalPages = 0;
  @Output() toggleHearing = new EventEmitter<HearingSelectionEvent>();
  @Output() toggleSection = new EventEmitter<SectionSelectionEvent>();
  @Output() toggleAll = new EventEmitter<boolean>();
  @Output() pageChange = new EventEmitter<number>();
}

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

describe('BulkResultEnforcementContainer', () => {
  let component: BulkResultEnforcementContainer;
  let fixture: ComponentFixture<BulkResultEnforcementContainer>;
  let navigate: jest.Mock;

  const buildState = (overrides: Partial<BulkResultEnforcementState>) =>
    ({
      bulkResultEnforcement: {
        filterOptions: { courtSession: 'ANY' },
        hearings: [],
        selectedHearingIds: [],
        hasSearched: false,
        ...overrides
      }
    } as BulkResultEnforcementFeatureState);

  const setup = (initialState: BulkResultEnforcementFeatureState) => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [BulkResultEnforcementContainer],
      providers: [
        provideMockStore({ initialState }),
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: AppConfigService, useValue: { appUrl: 'appUrl' } }
      ],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(BulkResultEnforcementContainer, {
        remove: {
          imports: [BulkResultEnforcementFiltersComponent, BulkResultEnforcementTableComponent]
        },
        add: {
          imports: [
            MockBulkResultEnforcementFiltersComponent,
            MockBulkResultEnforcementTableComponent
          ]
        }
      })
      .compileComponents();

    fixture = TestBed.createComponent(BulkResultEnforcementContainer);
    TestBed.inject(MockStore);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should create', waitForAsync(() => {
    setup(buildState({}));
    expect(component).toBeTruthy();
  }));

  it('should show neither the message nor the table before a search is performed', waitForAsync(() => {
    setup(buildState({ hasSearched: false }));

    expect(
      fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'))
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeNull();
  }));

  it('should show "No hearings found for selected filters" when the search returns none', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [] }));

    const message = fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'));
    expect(message.nativeElement.textContent).toContain('No hearings found for selected filters');
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeNull();
  }));

  it('should show the table and hide the message when the search returns hearings', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: ['1'] }));

    expect(
      fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'))
    ).toBeNull();
    expect(
      fixture.debugElement.query(By.directive(MockBulkResultEnforcementTableComponent))
    ).toBeTruthy();
  }));

  it('should show the total matched count from the search, not just the current page size', waitForAsync(() => {
    setup(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        selectedHearingIds: ['1'],
        totalMatched: 237
      })
    );

    const message = fixture.debugElement.query(By.css('[data-test-id="hearingsSummaryMessage"]'));
    expect(message.nativeElement.textContent).toContain('Showing 1 of 237 hearings on');
  }));

  it('should reset the selection when new filters are submitted', waitForAsync(() => {
    setup(buildState({}));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onSubmitFormFilters({ courtSession: 'ANY' });

    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultEnforcementActions.searchBulkResultEnforcement({
        filterOptions: { courtSession: 'ANY', pageNumber: 1 },
        resetSelection: true
      })
    );
  }));

  it('should preserve the selection when changing page', waitForAsync(() => {
    setup(buildState({ filterOptions: { courtSession: 'ANY', pageNumber: 1 } }));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');

    component.onPageChange(2);

    expect(dispatchSpy).toHaveBeenCalledWith(
      BulkResultEnforcementActions.searchBulkResultEnforcement({
        filterOptions: { courtSession: 'ANY', pageNumber: 2 },
        resetSelection: false
      })
    );
  }));

  it('should navigate to result-selected-hearings', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: ['1'] }));

    component.onResultSelectedCases();

    expect(navigate).toHaveBeenCalledWith(['result-selected-hearings'], {
      relativeTo: expect.anything()
    });
  }));
});
