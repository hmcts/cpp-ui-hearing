import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState, provideStore, Store } from '@ngrx/store';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { NEVER, Subject } from 'rxjs';
import { take } from 'rxjs/operators';
import { OrganisationUnit } from '@cpp/reference-data';
import { BulkResultingContainer } from '../bulk-resulting.container';
import { BulkResultingFiltersComponent, BulkResultingTableComponent } from '../../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../../components/bulk-resulting-table/bulk-resulting-table.component';
import { ValidationError } from '@cpp/pdk';
import {
  BULK_RESULTING_FEATURE_KEY,
  BulkResultingActions,
  BulkResultingEffects,
  bulkResultingFeatureReducer,
  BulkResultingFeatureState,
  getSelectedHearingIds
} from '../../state';
import { BulkResultingService } from '../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { SEARCH_ERROR_MESSAGES } from '../../utils/bulk-resulting.helper';
import {
  BulkResultingCourtRoomSection,
  BulkResultingFilters,
  BulkResultingHearing,
  BulkResultingSearchResult,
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
  @Input() maxSelection = 100;
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() totalPages = 0;
  @Input() selectionLocked = false;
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
        // the service counts every match, so a page of rows means at least that many
        totalMatched: (overrides.hearings ?? []).length,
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

  it('should say the search is running, and show neither earlier results nor pagination', waitForAsync(() => {
    setup(buildState({ hasSearched: false, replacingSearch: true }));

    expect(query('searchingMessage')).toBeTruthy();
    expect(query('searchStatus').nativeElement.getAttribute('role')).toBe('status');
    expect(query('noHearingsFoundMessage')).toBeNull();
    expect(fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))).toBeNull();
  }));

  it('should announce the search running and its outcome in one status region that stays on the page', waitForAsync(() => {
    setup(buildState({ hasSearched: false }));
    const mockStore = TestBed.inject(MockStore);
    const statusRegion = query('searchStatus').nativeElement as HTMLElement;
    const textInStatus = (testId: string) =>
      statusRegion.querySelector(`[data-test-id="${testId}"]`)?.textContent?.trim();

    expect(statusRegion.getAttribute('role')).toBe('status');
    expect(statusRegion.getAttribute('aria-live')).toBe('polite');
    expect(statusRegion.textContent?.trim()).toBe('');

    mockStore.setState(buildState({ hasSearched: false, replacingSearch: true }));
    fixture.detectChanges();
    expect(textInStatus('searchingMessage')).toBe('Searching for hearings');

    mockStore.setState(buildState({ hasSearched: true, hearings: [] }));
    fixture.detectChanges();
    expect(textInStatus('noHearingsFoundMessage')).toBe('No hearings found for selected filters.');

    mockStore.setState(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        displayedCount: 1,
        totalMatched: 1,
        filterOptions: {
          courtSession: 'ANY',
          hearingDate: '2024-08-13',
          courtCentre: { oucodeL3Name: 'Lavender Hill' } as OrganisationUnit
        }
      })
    );
    fixture.detectChanges();
    expect(textInStatus('hearingsSummaryMessage')).toContain(
      'Showing 1 of 1 hearings on 13/08/24 at Lavender Hill'
    );
    // the same element throughout, so only its text changes
    expect(query('searchStatus').nativeElement).toBe(statusRegion);
  }));

  it('should lock the selection and say the results are being shared while the batch is unanswered', waitForAsync(() => {
    setup(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        selectedHearingIds: ['1'],
        submitStatus: 'submitting',
        pendingBatch: {
          submission: { bulkId: 'bulk-1', hearingIds: ['1'] },
          results: []
        } as unknown as BulkResultingState['pendingBatch']
      })
    );

    const table = fixture.debugElement.query(By.directive(MockBulkResultingTableComponent));
    expect(table.componentInstance.selectionLocked).toBe(true);
    expect(query('submittingMessage').nativeElement.getAttribute('role')).toBe('status');
    expect(query('submittingMessage').nativeElement.textContent.trim()).toBe('Sharing the results');
  }));

  it('should not lock the selection of a new search while an earlier batch is unanswered', waitForAsync(() => {
    setup(
      buildState({
        hasSearched: true,
        hearings: [hearing],
        submitStatus: 'idle',
        pendingBatch: {
          submission: { bulkId: 'bulk-1', hearingIds: ['9'] },
          results: []
        } as unknown as BulkResultingState['pendingBatch']
      })
    );

    const table = fixture.debugElement.query(By.directive(MockBulkResultingTableComponent));
    expect(table.componentInstance.selectionLocked).toBe(false);
    expect(query('submittingMessage')).toBeNull();
  }));

  it('should not ask for another page while a search for new filters is unanswered', waitForAsync(() => {
    setup(buildState({ replacingSearch: true, filterOptions: { courtSession: 'ANY' } }));
    dispatch.mockClear();

    component.onPageChange(2);

    expect(dispatch).not.toHaveBeenCalled();
  }));

  it('should keep the table and pagination for an empty page while hearings still match', waitForAsync(() => {
    setup(
      buildState({
        hasSearched: true,
        hearings: [],
        totalMatched: 120,
        totalPages: 2,
        filterOptions: { courtSession: 'ANY', pageNumber: 2 }
      })
    );

    expect(query('noHearingsFoundMessage')).toBeNull();
    const table = fixture.debugElement.query(By.directive(MockBulkResultingTableComponent));
    expect(table.componentInstance.totalPages).toBe(2);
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

  it('should explain sharing above the page heading even with no matching hearings', waitForAsync(() => {
    setup(buildState({ hasSearched: true, hearings: [], inFlightCount: 3 }));

    const banner = query('inFlightBanner').nativeElement;
    const heading = fixture.nativeElement.querySelector('h1');
    expect(banner.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const message = banner.textContent.replace(/\s+/g, ' ');
    expect(message).toContain('Results for 3 cases are being shared');
    expect(message).toContain(
      'These cases are hidden from this list. Any case that fails to share will be shown here ' +
        "again with a 'Failed to share' label."
    );
  }));

  it('should use the singular for one case being shared', waitForAsync(() => {
    setup(buildState({ inFlightCount: 1 }));

    expect(query('inFlightBanner').nativeElement.textContent).toContain(
      'Results for 1 case are being shared'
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

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith(BulkResultingActions.loadBulkResultingConfig());
  }));

  it('should load the configured batch size when the screen is entered', waitForAsync(() => {
    setup(buildState({}));

    expect(dispatch).toHaveBeenCalledWith(BulkResultingActions.loadBulkResultingConfig());
  }));

  describe('selection', () => {
    const roomTwoHearing = {
      ...hearing,
      id: '2',
      courtRoomId: 'room-2',
      courtRoomName: 'Courtroom 2'
    } as BulkResultingHearing;
    const secondRoomOneHearing = { ...hearing, id: '3' } as BulkResultingHearing;

    const resultButton = (): HTMLButtonElement =>
      fixture.debugElement.query(By.css('button[aria-label="Result selected cases"]'))
        .nativeElement;
    const table = () =>
      fixture.debugElement.query(By.directive(MockBulkResultingTableComponent)).componentInstance;

    it('should disable "Result selected cases" until a case is selected', waitForAsync(() => {
      setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: [] }));
      expect(resultButton().disabled).toBe(true);
      expect(query('selectedCount').nativeElement.textContent.trim()).toBe('0 selected');
    }));

    it('should enable "Result selected cases" when one case is selected', waitForAsync(() => {
      setup(buildState({ hasSearched: true, hearings: [hearing], selectedHearingIds: ['1'] }));
      expect(resultButton().disabled).toBe(false);
      expect(query('selectedCount').nativeElement.textContent.trim()).toBe('1 selected');
    }));

    it('should count the cases selected on every page', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing],
          selectedHearingIds: ['1', 'other-page-1', 'other-page-2']
        })
      );
      expect(query('selectedCount').nativeElement.textContent.trim()).toBe('3 selected');
      expect(table().selectedHearingIds).toEqual(['1', 'other-page-1', 'other-page-2']);
    }));

    it('should give the table the configured cap and show it in the limit message', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing],
          maxBatchSize: 40
        } as Partial<BulkResultingState>)
      );
      expect(table().maxSelection).toBe(40);
      expect(query('selectionLimitMessage').nativeElement.textContent).toContain(
        'You can select up to 40 cases at a time.'
      );
      expect(query('selectionLimitReachedMessage')).toBeNull();
    }));

    it('should use a cap of 100 until the configured batch size has loaded', waitForAsync(() => {
      setup(buildState({ hasSearched: true, hearings: [hearing] }));
      expect(table().maxSelection).toBe(100);
    }));

    it('should say the maximum is reached when the selection is at the cap', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing],
          selectedHearingIds: ['1', 'other-page'],
          maxBatchSize: 2
        })
      );
      expect(query('selectionLimitReachedMessage').nativeElement.textContent).toContain(
        'You have selected the maximum of 2 cases.'
      );
    }));

    it('should announce the selected count and the limit message in a status region', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing],
          selectedHearingIds: ['1', 'other-page'],
          maxBatchSize: 2
        })
      );
      const status: HTMLElement = query('selectionStatus').nativeElement;
      expect(status.getAttribute('role')).toBe('status');
      expect(status.getAttribute('aria-live')).toBe('polite');
      expect(status.contains(query('selectedCount').nativeElement)).toBe(true);
      expect(status.contains(query('selectionLimitReachedMessage').nativeElement)).toBe(true);
    }));

    it('should select every case on the page in display order from the header box', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing, roomTwoHearing, secondRoomOneHearing]
        })
      );

      table().toggleAll.emit(true);

      expect(dispatch).toHaveBeenCalledWith(
        BulkResultingActions.setHearingsSelection({ hearingIds: ['1', '2', '3'], selected: true })
      );
    }));

    it('should deselect only the cases on the page from the header box', waitForAsync(() => {
      setup(
        buildState({
          hasSearched: true,
          hearings: [hearing, roomTwoHearing],
          selectedHearingIds: ['1', '2', 'other-page']
        })
      );

      table().toggleAll.emit(false);

      expect(dispatch).toHaveBeenCalledWith(
        BulkResultingActions.setHearingsSelection({ hearingIds: ['1', '2'], selected: false })
      );
    }));

    it('should pass a section toggle and a single case toggle to the store', waitForAsync(() => {
      setup(buildState({ hasSearched: true, hearings: [hearing, roomTwoHearing] }));

      table().toggleSection.emit({ hearingIds: ['2'], selected: true });
      table().toggleHearing.emit({ hearingId: '1', selected: false });

      expect(dispatch).toHaveBeenCalledWith(
        BulkResultingActions.setHearingsSelection({ hearingIds: ['2'], selected: true })
      );
      expect(dispatch).toHaveBeenCalledWith(
        BulkResultingActions.setHearingsSelection({ hearingIds: ['1'], selected: false })
      );
    }));
  });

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

/**
 * The real reducer and effects, with the search answers held back, so what the user can see and
 * do is checked while a search for new filters and a page change overlap.
 */
describe('BulkResultingContainer: new filters and paging (store and effects)', () => {
  let fixture: ComponentFixture<BulkResultingContainer>;
  let component: BulkResultingContainer;
  let store: Store<BulkResultingFeatureState>;
  let getHearings: jest.Mock;
  let answers: Subject<BulkResultingSearchResult>[];

  const court = { id: 'court-a', oucodeL3Name: 'Lavender Hill' } as OrganisationUnit;
  const filtersA: BulkResultingFilters = {
    courtCentre: court,
    hearingDate: '2024-08-13',
    courtSession: 'ANY'
  };
  const filtersB: BulkResultingFilters = { ...filtersA, hearingDate: '2024-08-12' };

  const row = (id: string, hearingDate: string): BulkResultingHearing =>
    ({ ...hearing, id, hearingDate, defendantName: `Defendant ${id}` } as BulkResultingHearing);
  const page = (hearings: BulkResultingHearing[], totalPages = 2): BulkResultingSearchResult => ({
    hearings,
    totalPages,
    totalMatched: totalPages * hearings.length,
    displayedCount: hearings.length,
    inFlightCount: 0
  });

  beforeEach(() => {
    answers = [];
    getHearings = jest.fn(() => {
      const answer = new Subject<BulkResultingSearchResult>();
      answers.push(answer);
      return answer;
    });
    TestBed.configureTestingModule({
      imports: [BulkResultingContainer],
      providers: [
        provideStore(),
        provideState(BULK_RESULTING_FEATURE_KEY, bulkResultingFeatureReducer),
        provideEffects(BulkResultingEffects),
        { provide: BulkResultingService, useValue: { getHearings, getConfig: () => NEVER } },
        { provide: NotepadParserService, useValue: {} },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate: jest.fn(), url: '/bulk-resulting' } }
      ],
      teardown: { destroyAfterEach: false }
    }).overrideComponent(BulkResultingContainer, {
      remove: { imports: [BulkResultingFiltersComponent, BulkResultingTableComponent] },
      add: { imports: [MockBulkResultingFiltersComponent, MockBulkResultingTableComponent] }
    });
    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(BulkResultingContainer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const query = (testId: string) =>
    fixture.debugElement.query(By.css(`[data-test-id="${testId}"]`));
  const table = (): MockBulkResultingTableComponent | null =>
    fixture.debugElement.query(By.directive(MockBulkResultingTableComponent))?.componentInstance ??
    null;
  const shownIds = (): string[] =>
    (table()?.sections ?? []).reduce<string[]>(
      (ids, section) => ids.concat(section.hearings.map(shown => shown.id)),
      []
    );
  const resultButton = (): HTMLButtonElement | null =>
    fixture.debugElement.query(By.css('button[aria-label="Result selected cases"]'))
      ?.nativeElement ?? null;
  const selection = (): string[] => {
    let ids: string[] = [];
    store
      .select(getSelectedHearingIds)
      .pipe(take(1))
      .subscribe(selected => (ids = selected));
    return ids;
  };
  const answer = (index: number, result: BulkResultingSearchResult) => {
    answers[index].next(result);
    answers[index].complete();
    fixture.detectChanges();
  };
  const select = (hearingId: string) => {
    table()?.toggleHearing.emit({ hearingId, selected: true });
    fixture.detectChanges();
  };

  // filters A answered, a case selected on page 1, then on page 2
  const selectOnTwoPages = () => {
    component.onSubmitFormFilters(filtersA);
    answer(0, page([row('a1', '2024-08-13')]));
    select('a1');
    component.onPageChange(2);
    fixture.detectChanges();
    answer(1, page([row('a2', '2024-08-13')]));
    select('a2');
  };

  it('should keep the selection from every page when paging within one search', () => {
    component.onSubmitFormFilters(filtersA);
    answer(0, page([row('a1', '2024-08-13')]));
    select('a1');

    component.onPageChange(2);
    fixture.detectChanges();
    // the page on screen stays usable until the next one loads
    expect(shownIds()).toEqual(['a1']);
    expect(resultButton()?.disabled).toBe(false);

    answer(1, page([row('a2', '2024-08-13')]));
    select('a2');

    expect(shownIds()).toEqual(['a2']);
    expect(table()?.currentPage).toBe(2);
    expect(selection()).toEqual(['a1', 'a2']);
    expect(query('selectedCount').nativeElement.textContent.trim()).toBe('2 selected');
  });

  it('should drop the selection from every page as soon as new filters are applied, and block selecting, paging and resulting until they answer', () => {
    selectOnTwoPages();
    expect(selection()).toEqual(['a1', 'a2']);

    component.onSubmitFormFilters(filtersB);
    fixture.detectChanges();

    expect(selection()).toEqual([]);
    expect(table()).toBeNull();
    expect(resultButton()).toBeNull();
    expect(query('searchingMessage')).toBeTruthy();

    component.onPageChange(2);
    store.dispatch(
      BulkResultingActions.setHearingsSelection({ hearingIds: ['a1'], selected: true })
    );
    fixture.detectChanges();
    expect(getHearings).toHaveBeenCalledTimes(3);
    expect(selection()).toEqual([]);

    answer(2, page([row('b1', '2024-08-12')], 1));

    expect(query('searchingMessage')).toBeNull();
    expect(shownIds()).toEqual(['b1']);
    expect(resultButton()?.disabled).toBe(true);
    expect(query('hearingsSummaryMessage').nativeElement.textContent).toContain('12/08/24');

    select('b1');
    expect(selection()).toEqual(['b1']);
    expect(resultButton()?.disabled).toBe(false);
  });

  it('should ignore the answer of a page change that new filters replaced', () => {
    component.onSubmitFormFilters(filtersA);
    answer(0, page([row('a1', '2024-08-13')]));
    select('a1');
    component.onPageChange(2);
    fixture.detectChanges();

    component.onSubmitFormFilters(filtersB);
    fixture.detectChanges();
    answers[1].next(page([row('a2', '2024-08-13')]));
    fixture.detectChanges();

    expect(table()).toBeNull();
    expect(selection()).toEqual([]);

    answer(2, page([row('b1', '2024-08-12')], 1));

    expect(shownIds()).toEqual(['b1']);
    expect(table()?.currentPage).toBe(1);
    expect(selection()).toEqual([]);
  });
});
