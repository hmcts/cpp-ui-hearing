import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { ApplyShareResultsConfirmationContainer } from '../apply-share-results-confirmation.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { BatchSubmitted } from '../../model';

describe('ApplyShareResultsConfirmationContainer', () => {
  let component: ApplyShareResultsConfirmationContainer;
  let fixture: ComponentFixture<ApplyShareResultsConfirmationContainer>;
  let navigate: jest.Mock;
  let submitBatch: jest.Mock;

  const submitErrorElement = () =>
    fixture.debugElement.query(By.css('[data-test-id="submitError"]'));

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    submitBatch = jest.fn();

    TestBed.configureTestingModule({
      imports: [ApplyShareResultsConfirmationContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })),
            submitBatch
          }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition: jest.fn() } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ApplyShareResultsConfirmationContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should navigate to check-result-selection when the back link is used', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    component.onBack();

    expect(navigate).toHaveBeenCalledWith(['..', 'check-result-selection'], {
      relativeTo: expect.anything()
    });
  }));

  it('should call submitBatch when onContinueAndShareResults is called', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    submitBatch.mockReturnValue(
      of<BatchSubmitted>({ bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] })
    );

    component.onContinueAndShareResults();

    expect(submitBatch).toHaveBeenCalled();
  }));

  it('should navigate to results-submitted once the submission succeeds', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    submitBatch.mockReturnValue(
      of<BatchSubmitted>({ bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] })
    );

    component.onContinueAndShareResults();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['..', 'results-submitted'], {
      relativeTo: expect.anything()
    });
  }));

  it('should disable the button while the submission is in flight', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    const response = new Subject<BatchSubmitted>();
    submitBatch.mockReturnValue(response);

    component.onContinueAndShareResults();
    fixture.detectChanges();

    expect(component.store.submitting()).toBe(true);
  }));

  it('should show a mapped error message and not navigate when the submission fails', waitForAsync(() => {
    setup();
    fixture.detectChanges();
    submitBatch.mockReturnValue(throwError(() => ({ error: { code: 'BATCH_SIZE_EXCEEDED' } })));

    component.onContinueAndShareResults();
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalledWith(['..', 'results-submitted'], expect.anything());
    expect(component.store.submitError()).toBe(
      'Too many cases selected. Reduce your selection and try again.'
    );
    expect(submitErrorElement()).toBeTruthy();
  }));
});
