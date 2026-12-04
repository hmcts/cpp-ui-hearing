import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { BulkResultingContainer } from '../bulk-resulting.container';
import { BulkResultingFiltersComponent, BulkResultingTableComponent } from '../../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../../components/bulk-resulting-table/bulk-resulting-table.component';
import { BulkResultingActions, BulkResultingFeatureState } from '../../state';
import {
  BulkResultingCourtRoomSection,
  BulkResultingFilters,
  BulkResultingHearing,
  BulkResultingState
} from '../../model';

@Component({ selector: 'bulk-resulting-filters', template: '' })
class MockBulkResultingFiltersComponent {
  @Input() initialValues: BulkResultingFilters | null;
  @Output() submitForm = new EventEmitter<BulkResultingFilters>();
}

@Component({ selector: 'bulk-resulting-table', template: '' })
class MockBulkResultingTableComponent {
  @Input() sections: BulkResultingCourtRoomSection[] = [];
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
} as BulkResultingHearing;

describe('BulkResultingContainer', () => {
  let component: BulkResultingContainer;
  let fixture: ComponentFixture<BulkResultingContainer>;
  let navigate: jest.Mock;

  const buildState = (overrides: Partial<BulkResultingState>) =>
    ({
      bulkResulting: {
        filterOptions: { courtSession: 'ANY' },
        hearings: [],
        selectedHearingIds: [],
        hasSearched: false,
        ...overrides
      }
    } as unknown as BulkResultingFeatureState);

  const setup = (initialState: BulkResultingFeatureState) => {
    navigate = jest.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [BulkResultingContainer],
      providers: [
        provideMockStore({ initialState }),
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(BulkResultingContainer, {
        remove: { imports: [BulkResultingFiltersComponent, BulkResultingTableComponent] },
        add: { imports: [MockBulkResultingFiltersComponent, MockBulkResultingTableComponent] }
      })
      .compileComponents();

    fixture = TestBed.createComponent(BulkResultingContainer);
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
    expect(fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))).toBeNull();
  }));

  it('should show "No hearings found for selected filters" when the search returns none', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [] }));

    const message = fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'));
    expect(message.nativeElement.textContent).toContain('No hearings found for selected filters');
    expect(fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))).toBeNull();
  }));

  it('should show the table and hide the message when the search returns hearings', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: ['1'] }));

    expect(
      fixture.debugElement.query(By.css('[data-test-id="noHearingsFoundMessage"]'))
    ).toBeNull();
    expect(fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))).toBeTruthy();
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
      BulkResultingActions.searchBulkResulting({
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
      BulkResultingActions.searchBulkResulting({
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
