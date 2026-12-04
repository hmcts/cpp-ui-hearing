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
import { ValidationError } from '@cpp/pdk';
import { BulkResultingActions, BulkResultingFeatureState } from '../../state';
import { SEARCH_ERROR_MESSAGES } from '../../utils/bulk-resulting.helper';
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
  @Output() resetFilters = new EventEmitter<void>();
  @Output() errors = new EventEmitter<ValidationError[] | null>();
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
  failedToShare: false,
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
  let dispatch: jest.SpyInstance;

  const buildState = (overrides: Partial<BulkResultingState>) =>
    ({
      bulkResulting: {
        filterOptions: { courtSession: 'ANY' },
        hearings: [],
        selectedHearingIds: [],
        hasSearched: false,
        displayedCount: 0,
        inFlightCount: 0,
        searchError: null,
        ...overrides
      }
    } as unknown as BulkResultingFeatureState);

  const query = (testId: string) =>
    fixture.debugElement.query(By.css(`[data-test-id="${testId}"]`));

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

    dispatch = jest.spyOn(TestBed.inject(MockStore), 'dispatch');
    fixture = TestBed.createComponent(BulkResultingContainer);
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
    expect(message.nativeElement.textContent).toContain('No hearings found for selected filters.');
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
        displayedCount: 1,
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

  it('should keep the filters when no hearings are found', waitForAsync(() => {
    const filterOptions = { courtSession: 'AM', hearingDate: '2024-08-13' } as BulkResultingFilters;
    setup(buildState({ hasSearched: true, hearings: [], filterOptions }));

    const filters = fixture.debugElement.query(By.directive(MockBulkResultingFiltersComponent));
    expect(filters.componentInstance.initialValues).toEqual(filterOptions);
  }));

  it('should show the in-flight banner when the user has cases being shared', waitForAsync(() => {
    setup(buildState({ inFlightCount: 3 }));

    expect(query('inFlightBanner').nativeElement.textContent).toContain(
      'Results for 3 case(s) are being shared'
    );
  }));

  it('should not show the in-flight banner when nothing is being shared', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [hearing], inFlightCount: 0 }));

    expect(query('inFlightBanner')).toBeNull();
  }));

  it('should show the search error instead of the results or the no hearings message', waitForAsync(() => {
    setup(buildState({ searchError: { status: 422, code: 'TOO_MANY_RESULTS' } }));

    expect(query('searchErrorMessage').nativeElement.textContent).toContain(
      SEARCH_ERROR_MESSAGES.TOO_MANY_RESULTS
    );
    expect(query('noHearingsFoundMessage')).toBeNull();
    expect(fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))).toBeNull();
  }));

  it('should show the error above the page still on screen when a page change fails', waitForAsync(() => {
    setup(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        filterOptions: { courtSession: 'ANY', pageNumber: 1 },
        totalPages: 3,
        searchError: { status: 503 }
      })
    );

    expect(query('searchErrorMessage').nativeElement.textContent).toContain(
      SEARCH_ERROR_MESSAGES.UNAVAILABLE
    );
    const table = fixture.debugElement.query(By.directive(MockBulkResultingTableComponent));
    expect(table).toBeTruthy();
    expect(table.componentInstance.currentPage).toBe(1);
  }));

  it('should refresh the last search, keeping the selection, when the screen is entered again', waitForAsync(() => {
    const filterOptions = {
      courtCentre: { id: 'court-a', oucodeL3Name: 'Lavender Hill' },
      hearingDate: '2024-08-13',
      courtSession: 'ANY',
      pageNumber: 2
    } as BulkResultingFilters;
    setup(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        selectedHearingIds: ['1'],
        filterOptions
      })
    );

    expect(dispatch).toHaveBeenCalledWith(
      BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: false })
    );
  }));

  it('should not search when the screen is entered for the first time', waitForAsync(() => {
    setup(buildState({ hasSearched: false }));

    expect(dispatch).not.toHaveBeenCalled();
  }));

  it('should show the service unavailable message for a 5xx', waitForAsync(() => {
    setup(buildState({ searchError: { status: 503 } }));

    expect(query('searchErrorMessage').nativeElement.textContent).toContain(
      SEARCH_ERROR_MESSAGES.UNAVAILABLE
    );
  }));

  it('should clear the filters, results and selection when the filters are reset', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: ['1'] }));
    const store = TestBed.inject(MockStore);
    const dispatchSpy = jest.spyOn(store, 'dispatch');
    const filters = fixture.debugElement.query(By.directive(MockBulkResultingFiltersComponent));

    filters.componentInstance.resetFilters.emit();

    expect(dispatchSpy).toHaveBeenCalledWith(BulkResultingActions.resetBulkResulting());
  }));

  it('should show the validation errors from the filters in an error summary', waitForAsync(() => {
    setup(buildState({}));
    const filters = fixture.debugElement.query(By.directive(MockBulkResultingFiltersComponent));

    filters.componentInstance.errors.emit([{ id: 'courtCentre', message: 'Select a court' }]);
    fixture.detectChanges();

    expect(query('validationErrorSummary').nativeElement.textContent).toContain('Select a court');

    filters.componentInstance.resetFilters.emit();
    fixture.detectChanges();

    expect(query('validationErrorSummary')).toBeNull();
  }));
});
