import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { Store, StoreModule } from '@ngrx/store';
import { take } from 'rxjs/operators';
import { OrganisationUnit } from '@cpp/reference-data';
import { ResultsSubmittedContainer } from '../results-submitted.container';
import {
  BULK_RESULTING_FEATURE_KEY,
  BulkResultingActions,
  bulkResultingReducer,
  initialState
} from '../../state';
import { BatchSubmission, BulkResultingHearing, BulkResultingState } from '../../model';
import { AppConfigService } from '../../../config';
import { BULK_RESULTING_SEARCH_PATH } from '../../bulk-resulting.paths';

const submittedState = (overrides: Partial<BulkResultingState> = {}): BulkResultingState => ({
  ...initialState,
  filterOptions: {
    ...initialState.filterOptions,
    courtCentre: { id: 'court-1' } as OrganisationUnit,
    hearingDate: '2024-08-13',
    pageNumber: 2
  },
  hasSearched: true,
  inFlightCount: 2,
  submitStatus: 'submitted',
  batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: [] },
  submittedResults: [
    { shortCode: 'WDN', label: 'Warrant withdrawn' },
    { shortCode: 'TEXT', label: 'Text' }
  ],
  ...overrides
});

/**
 * The real reducer, so "Result more cases" can be followed through the store to the state
 * the search screen starts from.
 */
describe('ResultsSubmittedContainer', () => {
  let fixture: ComponentFixture<ResultsSubmittedContainer>;
  let store: Store<{ bulkResulting: BulkResultingState }>;
  let navigate: jest.Mock;

  const setup = (state: BulkResultingState, cppHomeUrl = 'https://cpp.home') => {
    navigate = jest.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [
        ResultsSubmittedContainer,
        StoreModule.forRoot(
          { [BULK_RESULTING_FEATURE_KEY]: bulkResultingReducer },
          { initialState: { [BULK_RESULTING_FEATURE_KEY]: state } }
        )
      ],
      providers: [
        { provide: Router, useValue: { navigate } },
        { provide: AppConfigService, useValue: { cppHomeUrl } }
      ]
    });
    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(ResultsSubmittedContainer);
    fixture.detectChanges();
  };

  const byTestId = (id: string) => fixture.debugElement.query(By.css(`[data-test-id="${id}"]`));
  const text = (id: string) => byTestId(id)?.nativeElement.textContent.replace(/\s+/g, ' ').trim();

  const currentState = (): BulkResultingState => {
    let state: BulkResultingState;
    store
      .select(state => state[BULK_RESULTING_FEATURE_KEY])
      .pipe(take(1))
      .subscribe(value => (state = value));
    return state;
  };

  it('should confirm the number of cases taken for sharing in a "Results submitted" panel', () => {
    setup(submittedState());

    const panel = text('resultsSubmittedPanel');
    expect(panel).toContain('Results submitted');
    expect(panel).toContain('Sharing results for 2 case(s)');
  });

  it('should name the submitted results and say sharing can take several minutes', () => {
    setup(submittedState());

    expect(text('resultsBeingSharedMessage')).toBe(
      "Results 'Warrant withdrawn' and 'Text' are being shared for 2 case(s). This can take several minutes."
    );
  });

  it('should name a single submitted result in the singular', () => {
    setup(submittedState({ submittedResults: [{ shortCode: 'WDN', label: 'Warrant withdrawn' }] }));

    expect(text('resultsBeingSharedMessage')).toBe(
      "Result 'Warrant withdrawn' is being shared for 2 case(s). This can take several minutes."
    );
  });

  it('should quote each of three or more results, so a label with a comma reads as one', () => {
    setup(
      submittedState({
        submittedResults: [
          { shortCode: 'WDN', label: 'Warrant withdrawn' },
          { shortCode: 'TEXT', label: 'Text' },
          { shortCode: 'FO', label: 'Fine, costs' }
        ]
      })
    );

    expect(text('resultsBeingSharedMessage')).toBe(
      "Results 'Warrant withdrawn', 'Text' and 'Fine, costs' are being shared for 2 case(s). This can take several minutes."
    );
  });

  it('should say the user need not stay, and that the cases are hidden while being shared', () => {
    setup(submittedState());

    expect(text('noNeedToStayMessage')).toContain('You do not need to stay on this page');
    expect(text('noNeedToStayMessage')).toContain('result more cases');
    expect(text('hiddenWhileSharingMessage')).toContain(
      'hidden from the search results while they are being shared'
    );
    expect(text('hiddenWhileSharingMessage')).toContain("'Failed to share' label");
  });

  it('should not show the not taken note when every case was taken', () => {
    setup(submittedState());

    expect(byTestId('notTakenMessage')).toBeNull();
  });

  it('should note the cases another submission was already sharing', () => {
    setup(
      submittedState({
        batchSubmitted: { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: ['h2', 'h3'] }
      })
    );

    expect(text('resultsSubmittedPanel')).toContain('Sharing results for 1 case(s)');
    expect(text('notTakenMessage')).toContain('2 of the selected case(s) were not submitted');
    expect(text('notTakenMessage')).toContain('already being shared from another submission');
  });

  it('should link to the Common Platform home page', () => {
    setup(submittedState());

    const link = byTestId('commonPlatformHomeLink').nativeElement as HTMLAnchorElement;
    expect(link.textContent.trim()).toBe('Common platform home');
    expect(link.getAttribute('href')).toBe('https://cpp.home');
  });

  it('should link to the site root when no home page is configured', () => {
    setup(submittedState(), '');

    expect(byTestId('commonPlatformHomeLink').nativeElement.getAttribute('href')).toBe('/');
  });

  it('should clear the earlier bulk result and go back to search to run the last search again', () => {
    const before = submittedState();
    setup(before);

    byTestId('resultMoreCasesButton').nativeElement.click();

    const state = currentState();
    expect(state.batchSubmitted).toBeNull();
    expect(state.submittedResults).toEqual([]);
    expect(state.selectedHearingIds).toEqual([]);
    expect(state.results).toEqual([]);
    expect(state.submitStatus).toBe('idle');
    // the search screen runs the kept search again on entry, so the banner is current
    expect(state.hasSearched).toBe(true);
    expect(state.filterOptions).toEqual({ ...before.filterOptions, pageNumber: 1 });
    expect(navigate).toHaveBeenCalledWith([BULK_RESULTING_SEARCH_PATH]);
  });

  it('should leave the submitted cases out of the search it goes back to', () => {
    const h1 = { id: 'h1' } as BulkResultingHearing;
    const h2 = { id: 'h2' } as BulkResultingHearing;
    const h3 = { id: 'h3' } as BulkResultingHearing;
    // the warning screen, just before the batch is accepted
    setup(
      submittedState({
        hearings: [h1, h2, h3],
        hearingsById: { h1, h2, h3 },
        displayedCount: 3,
        totalMatched: 3,
        selectedHearingIds: ['h1', 'h2'],
        submitStatus: 'submitting',
        bulkId: 'bulk-1',
        pendingBatch: {
          submission: { bulkId: 'bulk-1', hearingIds: ['h1', 'h2'] } as BatchSubmission,
          results: []
        },
        batchSubmitted: null,
        submittedResults: []
      })
    );
    store.dispatch(
      BulkResultingActions.submitBulkBatchSuccess({
        batchSubmitted: { bulkId: 'bulk-1', takenCount: 2, notTakenHearingIds: [] }
      })
    );
    fixture.detectChanges();

    byTestId('resultMoreCasesButton').nativeElement.click();

    const state = currentState();
    expect(state.hearings).toEqual([h3]);
    expect(state.hearingsById).toEqual({ h3 });
    expect(state.displayedCount).toBe(1);
    expect(state.totalMatched).toBe(1);
    // the banner counts them before the refreshed search returns: 2 earlier plus the 2 taken
    expect(state.inFlightCount).toBe(4);
    expect(state.selectedHearingIds).toEqual([]);
  });

  it('should show nothing once the batch has been cleared', () => {
    setup(submittedState({ batchSubmitted: null }));

    expect(byTestId('resultsSubmittedPanel')).toBeNull();
    expect(byTestId('resultMoreCasesButton')).toBeNull();
  });
});
