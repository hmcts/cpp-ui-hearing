import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { defer, pipe, switchMap, tap } from 'rxjs';
import {
  BulkResultEnforcementHearing,
  BulkResultEnforcementVM,
  TemplateResultLine
} from '../model';
import { BulkResultEnforcementSubmissionState } from './bulk-result-enforcement-submission.store';
import { BulkResultEnforcementService } from '../services/bulk-result-enforcement.service';
import {
  buildBatchSubmission,
  groupHearingsIntoSections,
  mapBatchSubmissionErrorToMessage
} from '../utils/bulk-result-enforcement.helper';
import { withBulkResultEnforcementSearch } from './bulk-result-enforcement-search.store';
import { withBulkResultEnforcementBusinessTypes } from './bulk-result-enforcement-business-types.store';
import { withBulkResultEnforcementResultDefinitions } from './bulk-result-enforcement-result-definitions.store';
import { withBulkResultingConfig } from './bulk-result-enforcement-config.store';
import { withBulkResultEnforcementSubmission } from './bulk-result-enforcement-submission.store';
import { withBulkResultEnforcementAllocateHearing } from './bulk-result-enforcement-allocate-hearing.store';

function resolveHearingsBusinessTypeDescription(
  hearings: BulkResultEnforcementHearing[],
  businessTypeDescriptionsByCode: Record<string, string>
): BulkResultEnforcementHearing[] {
  return hearings.map(hearing => ({
    ...hearing,
    businessType: businessTypeDescriptionsByCode[hearing.businessType] ?? hearing.businessType
  }));
}

export const BulkResultEnforcementStore = signalStore(
  withBulkResultEnforcementSearch(),
  withBulkResultEnforcementBusinessTypes(),
  withBulkResultEnforcementResultDefinitions(),
  withBulkResultingConfig(),
  withBulkResultEnforcementSubmission(),
  withBulkResultEnforcementAllocateHearing(),
  withComputed(store => ({
    hearingsWithBusinessTypeDescription: computed(() =>
      resolveHearingsBusinessTypeDescription(
        store.hearings(),
        store.businessTypeDescriptionsByCode()
      )
    ),
    selectedHearingsWithBusinessTypeDescription: computed(() =>
      resolveHearingsBusinessTypeDescription(
        store.selectedHearings(),
        store.businessTypeDescriptionsByCode()
      )
    )
  })),
  withComputed(store => ({
    vm: computed(
      (): BulkResultEnforcementVM => ({
        sections: groupHearingsIntoSections(store.hearingsWithBusinessTypeDescription()),
        totalNumber: store.displayedCount(),
        totalMatched: store.totalMatched(),
        totalPages: store.totalPages(),
        pageSize: store.pageSize(),
        selectedHearingIds: store.selectedHearingIds(),
        hasSearched: store.hasSearched(),
        inFlightCount: store.inFlightCount()
      })
    ),
    maxSelection: computed((): number => store.maxBatchSize())
  })),
  withMethods((store, bulkResultEnforcementService = inject(BulkResultEnforcementService)) => ({
    // Lives here, rather than inside withBulkResultEnforcementSubmission's own
    // feature, because it needs to read state from every other feature
    // composed into this store (selected hearings, resolved results, the
    // search filters' court centre/hearing date) - a signalStoreFeature only
    // sees its own state unless it explicitly declares the input it requires,
    // which no feature in this store does today.
    submitBatch: rxMethod<void>(
      pipe(
        tap(() =>
          patchState(
            store,
            (): Partial<BulkResultEnforcementSubmissionState> => ({
              submitting: true,
              submitError: null
            })
          )
        ),
        switchMap(() => {
          // Error indices refer to the flattened template submitted in this request.
          let template: TemplateResultLine[] = [];
          // defer, so a template that can't be built (MissingResultCategoryError)
          // reaches the error handler below rather than ending the rxMethod.
          return defer(() => {
            const submission = buildBatchSubmission({
              selectedHearingIds: store.selectedHearingIds(),
              courtCentreId: store.filterOptions().courtCentre?.id ?? '',
              hearingDate: store.filterOptions().hearingDate ?? '',
              resolvedResultEntries: store.resolvedResultEntries(),
              attendanceType: store.attendanceType()
            });
            template = submission.template;
            return bulkResultEnforcementService.submitBatch(submission);
          }).pipe(
            tapResponse({
              next: lastSubmission =>
                patchState(store, () => ({ submitting: false, lastSubmission })),
              error: (error: unknown) =>
                patchState(store, () => ({
                  submitting: false,
                  submitError: mapBatchSubmissionErrorToMessage(error, template)
                }))
            })
          );
        })
      )
    )
  }))
);
