import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Action, ActionReducer, Store, StoreModule } from '@ngrx/store';
import { OrganisationUnit } from '@cpp/reference-data';
import {
  CHECK_YOUR_SELECTION_STEP_PATH,
  ShareResultsWarningContainer
} from '../share-results-warning.container';
import {
  BULK_RESULTING_FEATURE_KEY,
  BulkResultingActions,
  bulkResultingReducer,
  initialState,
  SUBMIT_BUTTON_ID
} from '../../state';
import { BulkParsedResult, BulkResultEntry, BulkResultingState } from '../../model';
import { SUBMIT_ERROR_MESSAGES } from '../../utils/bulk-result-submission.helper';

const savedResult: BulkResultEntry = {
  id: 'r1',
  shortCode: 'WDN',
  label: 'Warrant withdrawn',
  status: 'saved',
  parsedResult: {
    resultDefinitionId: 'def-1',
    shortCode: 'WDN',
    label: 'Warrant withdrawn',
    resultLevel: 'C',
    category: 'F',
    promptChoices: []
  } as unknown as BulkParsedResult,
  resultPrompts: [],
  errorMessage: null
};

/**
 * The real reducer, so the bulkId the screen makes and keeps can be followed through the
 * store, as it would be in the app.
 */
describe('ShareResultsWarningContainer', () => {
  let fixture: ComponentFixture<ShareResultsWarningContainer>;
  let store: Store<{ bulkResulting: BulkResultingState }>;
  let dispatched: Action[];
  let navigate: jest.Mock;
  const route = {};

  const setup = (overrides: Partial<BulkResultingState> = {}) => {
    navigate = jest.fn().mockResolvedValue(true);
    dispatched = [];
    const recording =
      (reducer: ActionReducer<BulkResultingState>): ActionReducer<BulkResultingState> =>
      (state, action) => {
        if (!action.type.startsWith('@ngrx')) {
          dispatched.push(action);
        }
        return reducer(state, action);
      };
    TestBed.configureTestingModule({
      imports: [
        ShareResultsWarningContainer,
        StoreModule.forRoot({}),
        StoreModule.forFeature(BULK_RESULTING_FEATURE_KEY, bulkResultingReducer, {
          initialState: {
            ...initialState,
            filterOptions: {
              courtCentre: { id: 'court-1' } as OrganisationUnit,
              hearingDate: '2024-08-13'
            },
            selectedHearingIds: ['h1', 'h2'],
            results: [savedResult],
            ...overrides
          },
          metaReducers: [recording]
        })
      ],
      providers: [
        { provide: ActivatedRoute, useValue: route },
        { provide: Router, useValue: { navigate } }
      ]
    });
    store = TestBed.inject(Store);
    fixture = TestBed.createComponent(ShareResultsWarningContainer);
    fixture.detectChanges();
  };

  const state = (): BulkResultingState => {
    let current!: BulkResultingState;
    store.subscribe(value => (current = value.bulkResulting)).unsubscribe();
    return current;
  };

  const byTestId = (testId: string) =>
    fixture.debugElement.query(By.css(`[data-test-id="${testId}"]`));

  const submissions = () =>
    dispatched
      .filter(action => action.type === BulkResultingActions.submitBulkBatch.type)
      .map(
        action => (action as ReturnType<typeof BulkResultingActions.submitBulkBatch>).submission
      );

  const continueButton = () => byTestId('continueAndShareResultsButton').nativeElement;

  it('should show the CRA-401 warning', () => {
    setup();
    expect(byTestId('shareResultsWarningHeading').nativeElement.textContent.trim()).toBe(
      'Do you want to apply and share results to the selected cases?'
    );
    const warning = byTestId('shareResultsWarningText').nativeElement.textContent.replace(
      /\s+/g,
      ' '
    );
    expect(warning).toContain('This will apply and share the results for all the selected cases.');
    expect(warning).toContain(
      'Future amendments will have to be done by accessing individual case(s)'
    );
    expect(continueButton().textContent.trim()).toBe('Continue and share results');
    expect(continueButton().id).toBe(SUBMIT_BUTTON_ID);
  });

  it('should make the bulkId on reaching the screen', () => {
    setup();
    expect(state().bulkId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('should submit the batch with the bulkId made', () => {
    setup();
    const bulkId = state().bulkId;
    continueButton().click();

    expect(submissions()).toEqual([
      {
        bulkId,
        courtCentreId: 'court-1',
        hearingDate: '2024-08-13',
        hearingIds: ['h1', 'h2'],
        template: [
          {
            lineId: 'r1',
            resultDefinitionId: 'def-1',
            shortCode: 'WDN',
            resultLabel: 'Warrant withdrawn',
            level: 'CASE',
            category: 'F',
            prompts: []
          }
        ],
        attendanceType: 'NOT_PRESENT'
      }
    ]);
    expect(state().submitStatus).toBe('submitting');
  });

  it('should disable the button while the batch is in flight', () => {
    setup();
    continueButton().click();
    fixture.detectChanges();

    expect(continueButton().disabled).toBe(true);
    continueButton().click();
    expect(submissions()).toHaveLength(1);
  });

  it('should hide Back while the batch is in flight, so what was sent cannot be changed', () => {
    setup();
    continueButton().click();
    fixture.detectChanges();

    expect(byTestId('backLink')).toBeNull();

    store.dispatch(BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } }));
    fixture.detectChanges();

    expect(byTestId('backLink')).toBeTruthy();
  });

  it('should show a 503 and resend the same bulkId when the user tries again', () => {
    setup();
    const bulkId = state().bulkId;
    continueButton().click();
    store.dispatch(BulkResultingActions.submitBulkBatchFailure({ error: { status: 503 } }));
    fixture.detectChanges();

    expect(byTestId('submitErrorSummary').nativeElement.textContent).toContain(
      SUBMIT_ERROR_MESSAGES.TRY_AGAIN
    );
    expect(continueButton().disabled).toBe(false);

    continueButton().click();
    expect(submissions().map(submission => submission.bulkId)).toEqual([bulkId, bulkId]);
  });

  it('should keep the bulkId kept for a resend when the user comes back to the screen', () => {
    setup({ bulkId: 'kept-bulk-id', submitStatus: 'failed', submitError: { status: 503 } });

    expect(state().bulkId).toBe('kept-bulk-id');
    // coming back clears the earlier message
    expect(byTestId('submitErrorSummary')).toBeNull();
  });

  it('should make a new bulkId after the cases, results or attendance change', () => {
    setup({ bulkId: 'kept-bulk-id' });
    store.dispatch(
      BulkResultingActions.setHearingsSelection({ hearingIds: ['h2'], selected: false })
    );
    continueButton().click();

    const [submission] = submissions();
    expect(submission.bulkId).not.toBe('kept-bulk-id');
    expect(submission.bulkId).toMatch(/^[0-9a-f-]{36}$/);
    expect(submission.hearingIds).toEqual(['h1']);
  });

  it('should send a new bulkId after the service refuses it as reused', () => {
    setup();
    const bulkId = state().bulkId;
    continueButton().click();
    store.dispatch(
      BulkResultingActions.submitBulkBatchFailure({
        error: { status: 409, code: 'BULK_ID_REUSED' }
      })
    );
    fixture.detectChanges();
    expect(byTestId('submitErrorSummary').nativeElement.textContent).toContain(
      SUBMIT_ERROR_MESSAGES.BULK_ID_REUSED
    );

    continueButton().click();
    const [, resent] = submissions();
    expect(resent.bulkId).not.toBe(bulkId);
  });

  it('should send a new bulkId when the user tries again after no cases were taken', () => {
    setup();
    const bulkId = state().bulkId;
    continueButton().click();
    store.dispatch(
      BulkResultingActions.submitBulkBatchFailure({
        error: { status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1', 'h2'] }
      })
    );
    fixture.detectChanges();

    continueButton().click();
    const [, resent] = submissions();
    expect(resent.bulkId).not.toBe(bulkId);
    expect(resent.bulkId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('should show that the request is not valid when the court centre is missing', () => {
    setup({ filterOptions: { hearingDate: '2024-08-13' } });
    continueButton().click();
    fixture.detectChanges();

    expect(submissions()).toEqual([]);
    expect(state().submitStatus).toBe('failed');
    expect(byTestId('submitErrorSummary').nativeElement.textContent).toContain(
      SUBMIT_ERROR_MESSAGES.INVALID_REQUEST
    );
  });

  it('should show a refusal by code', () => {
    setup();
    continueButton().click();
    store.dispatch(
      BulkResultingActions.submitBulkBatchFailure({
        error: { status: 409, code: 'NO_HEARINGS_TAKEN', hearingIds: ['h1', 'h2'] }
      })
    );
    fixture.detectChanges();

    expect(byTestId('submitErrorSummary').nativeElement.textContent).toContain(
      SUBMIT_ERROR_MESSAGES.NO_HEARINGS_TAKEN
    );
  });

  it('should go back to Check your selection', () => {
    setup();
    byTestId('backLink').nativeElement.click();
    expect(navigate).toHaveBeenCalledWith(CHECK_YOUR_SELECTION_STEP_PATH, { relativeTo: route });
    expect(CHECK_YOUR_SELECTION_STEP_PATH).toEqual(['..', 'check']);
  });
});
