import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { TranslateService } from '@ngx-translate/core';
import { combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  PdkButton,
  PdkCore,
  PdkFormFieldComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkRadioGroupComponent,
  PdkSummaryList
} from '@cpp/pdk';
import { AttendanceTypeEnum } from '../../core/model/defendants-attendance';
import { ResultPromptsSummaryComponent } from '../../results/common/components/result-prompts-summary.component';
import { BulkResultEntry } from '../model';
import {
  BulkResultingActions,
  BulkResultingFeatureState,
  getBulkAttendanceType,
  getBulkResults,
  getIsJourneySubmitting,
  getSelectedHearingIds
} from '../state';

// the results screen and the warning screen (CRA-401), relative to this screen
export const RESULTS_SCREEN_PATH = ['..', 'result-selected-hearings'];
export const SHARE_RESULTS_WARNING_PATH = ['..', 'warning'];

interface CheckYourSelectionVM {
  selectedCount: number;
  // 'case' for one selected case, 'cases' otherwise
  selectedCasesNoun: string;
  results: (BulkResultEntry & { hasPrompts: boolean })[];
  attendanceType: AttendanceTypeEnum;
  // what is shown was sent and is unanswered, so it cannot be changed or sent again
  isSubmitting: boolean;
}

/**
 * Check your selection (CRA-398): how many cases the results apply to, the results with their
 * details, and the attendance recorded for every case. The cases are not listed, and there
 * are no Change links: Back returns to the results screen with everything kept.
 */
@Component({
  selector: 'check-your-selection-container',
  templateUrl: './check-your-selection.container.html',
  imports: [
    AsyncPipe,
    FormsModule,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkLinkDirective,
    PdkFormFieldComponent,
    PdkRadioGroupComponent,
    PdkSummaryList,
    ResultPromptsSummaryComponent
  ]
})
export class CheckYourSelectionContainer {
  readonly vm$: Observable<CheckYourSelectionVM>;
  attendanceOptions: { label: string; value: AttendanceTypeEnum }[] = [];

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router,
    translate: TranslateService
  ) {
    this.vm$ = combineLatest([
      this.store.pipe(select(getSelectedHearingIds)),
      this.store.pipe(select(getBulkResults)),
      this.store.pipe(select(getBulkAttendanceType)),
      this.store.pipe(select(getIsJourneySubmitting))
    ]).pipe(
      map(([selectedHearingIds, results, attendanceType, isSubmitting]) => ({
        selectedCount: selectedHearingIds.length,
        selectedCasesNoun: selectedHearingIds.length === 1 ? 'case' : 'cases',
        results: results.map(result => ({
          ...result,
          hasPrompts: (result.parsedResult?.promptChoices ?? []).length > 0
        })),
        attendanceType,
        isSubmitting
      }))
    );

    // the same options as the defendant attendance on Manage hearings
    translate
      .get(['COMMON.IN_PERSON', 'COMMON.BY_VIDEO', 'COMMON.NOT_PRESENT'])
      .subscribe(labels => {
        this.attendanceOptions = [
          { label: labels['COMMON.IN_PERSON'], value: AttendanceTypeEnum.IN_PERSON },
          { label: labels['COMMON.BY_VIDEO'], value: AttendanceTypeEnum.BY_VIDEO },
          { label: labels['COMMON.NOT_PRESENT'], value: AttendanceTypeEnum.NOT_PRESENT }
        ];
      });
  }

  onAttendanceTypeChange(attendanceType: AttendanceTypeEnum, isSubmitting = false): void {
    if (isSubmitting) {
      return;
    }
    this.store.dispatch(BulkResultingActions.setBulkAttendanceType({ attendanceType }));
  }

  onBack(): void {
    this.router.navigate(RESULTS_SCREEN_PATH, { relativeTo: this.route });
  }

  onSaveAndShare(isSubmitting = false): void {
    if (isSubmitting) {
      return;
    }
    this.router.navigate(SHARE_RESULTS_WARNING_PATH, { relativeTo: this.route });
  }
}
