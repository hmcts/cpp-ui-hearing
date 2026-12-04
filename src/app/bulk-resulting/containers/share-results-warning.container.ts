import { Component, OnInit } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { combineLatest, Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { v4 as uuid } from 'uuid';
import {
  PdkButton,
  PdkCore,
  PdkErrorSummaryComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkWarningTextComponent,
  ValidationError
} from '@cpp/pdk';
import {
  BulkResultingActions,
  BulkResultingFeatureState,
  getBatchSubmission,
  getIsSubmitting,
  getSubmitErrors,
  SUBMIT_BUTTON_ID
} from '../state';

// Check your selection (CRA-398), relative to this screen
export const CHECK_YOUR_SELECTION_STEP_PATH = ['..', 'check'];

interface ShareResultsWarningVM {
  errors: ValidationError[];
  isSubmitting: boolean;
}

/**
 * The warning before the results are shared (CRA-401). Continuing submits the batch; the
 * service answers at once and the user moves on to Results submitted. A refusal is shown
 * here, and trying again sends the same bulkId unless the cases, results or attendance
 * have changed since.
 */
@Component({
  selector: 'share-results-warning-container',
  templateUrl: './share-results-warning.container.html',
  imports: [
    AsyncPipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkLinkDirective,
    PdkErrorSummaryComponent,
    PdkWarningTextComponent
  ]
})
export class ShareResultsWarningContainer implements OnInit {
  readonly submitButtonId = SUBMIT_BUTTON_ID;
  readonly vm$: Observable<ShareResultsWarningVM>;

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.vm$ = combineLatest([
      this.store.pipe(select(getSubmitErrors)),
      this.store.pipe(select(getIsSubmitting))
    ]).pipe(map(([errors, isSubmitting]) => ({ errors, isSubmitting })));
  }

  // reaching the warning screen makes the bulkId, unless one is kept for a resend
  ngOnInit(): void {
    this.store.dispatch(BulkResultingActions.prepareBulkSubmission({ bulkId: uuid() }));
  }

  onBack(): void {
    this.router.navigate(CHECK_YOUR_SELECTION_STEP_PATH, { relativeTo: this.route });
  }

  onContinue(isSubmitting: boolean): void {
    if (isSubmitting) {
      return;
    }
    // a bulkId the service refused as reused has been dropped, so a new one is made here
    this.store.dispatch(BulkResultingActions.prepareBulkSubmission({ bulkId: uuid() }));
    this.store.pipe(select(getBatchSubmission), take(1)).subscribe(submission => {
      if (submission) {
        this.store.dispatch(BulkResultingActions.submitBulkBatch({ submission }));
      } else {
        // the court, date, cases or results are missing, so the user is sent back to check them
        this.store.dispatch(
          BulkResultingActions.submitBulkBatchFailure({
            error: { status: 400, code: 'INVALID_REQUEST' }
          })
        );
      }
    });
  }
}
