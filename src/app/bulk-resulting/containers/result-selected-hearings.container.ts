import {
  AfterViewChecked,
  Component,
  DestroyRef,
  ElementRef,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren
} from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { filter, map, take } from 'rxjs/operators';
import { v4 as uuid } from 'uuid';
import {
  PdkButton,
  PdkCore,
  PdkErrorSummaryComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkPaginationComponent,
  PdkTableComponent,
  PdkTableHeadDirective,
  PdkTableHeaderDirective,
  PdkTableBodyDirective,
  PdkTableRowDirective,
  PdkTableCellDirective,
  ValidationError
} from '@cpp/pdk';
import { SetSelectedHearingDateAction } from '../../core/actions';
import { AppState } from '../../core/reducers';
import { DraftResultPrompt } from '../../results/results.interfaces';
import {
  BulkResultDefinition,
  BulkResultDefinitionsStatus,
  BulkResultEntry,
  BulkResultingCourtRoomSection
} from '../model';
import {
  groupHearingsIntoSections,
  sortForDisplay,
  toSectionHeading
} from '../utils/bulk-resulting.helper';
import {
  BulkResultingActions,
  BulkResultingFeatureState,
  getBulkResultDefinitions,
  getBulkResultDefinitionsStatus,
  getBulkResults,
  getCanContinueWithResults,
  getIsJourneySubmitting,
  getSearchedHearingDate,
  getSelectedHearingIds,
  getSelectedHearings,
  getShouldLoadBulkResultDefinitions
} from '../state';
import { BulkResultingColumn } from '../components/bulk-resulting-table/bulk-resulting-table.component';
import { BulkResultEntryComponent, BulkResultSelectComponent } from '../components';

const PAGE_SIZE = 10;

// the Check your selection step (CRA-398), relative to this screen
export const CHECK_YOUR_SELECTION_PATH = ['..', 'check'];

// the hearing date the date prompts check a future date against; other screens set it too
const getRootSelectedHearingDate = (state: AppState): string | null =>
  state.hearings?.selectedHearingDate ?? null;

interface ResultSelectedHearingsVM {
  sections: BulkResultingCourtRoomSection[];
  totalNumber: number;
  currentPage: number;
  totalPages: number;
}

// a case or result removed by the user; the focus goes to the one that takes its place
type PendingFocus =
  | { kind: 'hearing'; hearingId: string; index: number }
  | { kind: 'result'; resultId: string; index: number };

interface ResultInformationVM {
  results: BulkResultEntry[];
  resultDefinitions: BulkResultDefinition[];
  resultDefinitionsStatus: BulkResultDefinitionsStatus;
  canContinue: boolean;
  hearingDate: string | null;
  // the results were sent and are unanswered, so they cannot be changed
  isSubmitting: boolean;
}

@Component({
  selector: 'result-selected-hearings-container',
  templateUrl: './result-selected-hearings.container.html',
  styleUrls: ['./result-selected-hearings.container.scss'],
  imports: [
    AsyncPipe,
    DatePipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkErrorSummaryComponent,
    PdkLinkDirective,
    PdkPaginationComponent,
    PdkTableComponent,
    PdkTableHeadDirective,
    PdkTableHeaderDirective,
    PdkTableBodyDirective,
    PdkTableRowDirective,
    PdkTableCellDirective,
    BulkResultEntryComponent,
    BulkResultSelectComponent
  ]
})
export class ResultSelectedHearingsContainer implements OnInit, AfterViewChecked, OnDestroy {
  readonly pageSize = PAGE_SIZE;
  readonly vm$: Observable<ResultSelectedHearingsVM>;
  readonly resultsVM$: Observable<ResultInformationVM>;
  // the cases and results were sent and are unanswered, so they cannot be changed
  readonly isJourneySubmitting$: Observable<boolean>;

  // the same columns as the search screen
  readonly columnConfig: BulkResultingColumn[] = [
    { key: 'businessTypeDescription', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant name' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offence' }
  ];

  // "Add another result" opens an empty "Select result" field below the results
  addingResult = false;
  validationErrors: ValidationError[] = [];
  // the result just chosen, whose heading takes the focus from the Select result field
  focusResultId: string | null = null;
  // the Select result field was opened by the user, so it takes the focus
  focusResultSelect = false;

  @ViewChildren('removeLink') removeLinks?: QueryList<ElementRef<HTMLElement>>;
  @ViewChildren(BulkResultEntryComponent) resultEntries?: QueryList<BulkResultEntryComponent>;
  @ViewChild('selectedHearingsHeading') selectedHearingsHeading?: ElementRef<HTMLElement>;

  private pendingFocus: PendingFocus | null = null;

  private readonly currentPage$ = new BehaviorSubject<number>(1);
  private errorsByResultId: Record<string, ValidationError[]> = {};
  private hearingDateSet: { hearingDate: string; previousHearingDate: string | null } | null = null;

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router,
    private destroyRef: DestroyRef
  ) {
    this.vm$ = combineLatest([
      this.store.pipe(select(getSelectedHearings)),
      this.currentPage$
    ]).pipe(
      map(([selection, requestedPage]) => {
        // the selection is in the order it was made; group it the way the search screen does
        const selectedHearings = sortForDisplay(selection);
        const totalPages = Math.max(1, Math.ceil(selectedHearings.length / PAGE_SIZE));
        // removing the cases on the last page moves back a page
        const currentPage = Math.min(requestedPage, totalPages);
        const pageHearings = selectedHearings.slice(
          (currentPage - 1) * PAGE_SIZE,
          currentPage * PAGE_SIZE
        );

        return {
          sections: groupHearingsIntoSections(pageHearings),
          totalNumber: selectedHearings.length,
          currentPage,
          totalPages
        };
      })
    );

    this.isJourneySubmitting$ = this.store.pipe(select(getIsJourneySubmitting));

    this.resultsVM$ = combineLatest([
      this.store.pipe(select(getBulkResults)),
      this.store.pipe(select(getBulkResultDefinitions)),
      this.store.pipe(select(getBulkResultDefinitionsStatus)),
      this.store.pipe(select(getCanContinueWithResults)),
      this.store.pipe(select(getSearchedHearingDate)),
      this.isJourneySubmitting$
    ]).pipe(
      map(
        ([
          results,
          resultDefinitions,
          resultDefinitionsStatus,
          canContinue,
          hearingDate,
          isSubmitting
        ]) => ({
          results,
          resultDefinitions,
          resultDefinitionsStatus,
          canContinue,
          hearingDate,
          isSubmitting
        })
      )
    );
  }

  ngOnInit(): void {
    combineLatest([
      this.store.pipe(select(getSearchedHearingDate)),
      this.store.pipe(select(getShouldLoadBulkResultDefinitions)),
      this.store.pipe(select(getRootSelectedHearingDate))
    ])
      .pipe(take(1))
      .subscribe(([hearingDate, shouldLoad, previousHearingDate]) => {
        if (!hearingDate) {
          return;
        }
        // a date prompt that must be in the future is checked against the hearing date
        this.hearingDateSet = { hearingDate, previousHearingDate };
        this.store.dispatch(new SetSelectedHearingDateAction(hearingDate));
        if (shouldLoad) {
          this.store.dispatch(BulkResultingActions.loadBulkResultDefinitions({ hearingDate }));
        }
      });

    // removing the last case, or a new search answering, leaves nothing to result
    this.store
      .pipe(
        select(getSelectedHearingIds),
        filter(selectedHearingIds => selectedHearingIds.length === 0),
        take(1),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.router.navigate(['..'], { relativeTo: this.route }));
  }

  // the hearing list and Manage hearings get back the date they had, unless it has changed since
  ngOnDestroy(): void {
    const hearingDateSet = this.hearingDateSet;
    if (!hearingDateSet) {
      return;
    }
    this.store.pipe(select(getRootSelectedHearingDate), take(1)).subscribe(selectedHearingDate => {
      if (selectedHearingDate === hearingDateSet.hearingDate) {
        this.store.dispatch(new SetSelectedHearingDateAction(hearingDateSet.previousHearingDate));
      }
    });
  }

  sectionHeading(section: BulkResultingCourtRoomSection): string {
    return toSectionHeading(section);
  }

  onPageChange(page: number): void {
    this.currentPage$.next(page);
  }

  // removing the last case goes back to search (see ngOnInit)
  onRemoveHearing(hearingId: string): void {
    this.pendingFocus = {
      kind: 'hearing',
      hearingId,
      index: Math.max(0, this.removeLinkIndex(hearingId))
    };
    this.store.dispatch(
      BulkResultingActions.setHearingsSelection({ hearingIds: [hearingId], selected: false })
    );
  }

  onBack(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  onSelectResult(resultDefinition: BulkResultDefinition, orderedDate: string | null): void {
    if (!orderedDate) {
      return;
    }
    this.addingResult = false;
    this.focusResultSelect = false;
    const resultId = uuid();
    this.focusResultId = resultId;
    this.store.dispatch(
      BulkResultingActions.addBulkResult({ resultId, resultDefinition, orderedDate })
    );
  }

  onSaveResultPrompts(resultId: string, resultPrompts: DraftResultPrompt[]): void {
    this.onResultErrors(resultId, null);
    this.store.dispatch(BulkResultingActions.saveBulkResultPrompts({ resultId, resultPrompts }));
  }

  onEditResult(resultId: string): void {
    this.store.dispatch(BulkResultingActions.editBulkResult({ resultId }));
  }

  onDeleteResult(resultId: string): void {
    this.onResultErrors(resultId, null);
    const entries = this.resultEntries?.toArray() ?? [];
    const index = entries.findIndex(entry => entry.result.id === resultId);
    if (entries.length > 1) {
      this.pendingFocus = { kind: 'result', resultId, index: Math.max(0, index) };
    } else {
      // the last result goes, so the Select result field opens in its place
      this.focusResultSelect = true;
    }
    this.store.dispatch(BulkResultingActions.deleteBulkResult({ resultId }));
  }

  onResultErrors(resultId: string, errors: ValidationError[] | null): void {
    const errorsByResultId = { ...this.errorsByResultId };
    delete errorsByResultId[resultId];
    if (errors?.length) {
      errorsByResultId[resultId] = errors;
    }
    this.errorsByResultId = errorsByResultId;
    this.validationErrors = Object.values(this.errorsByResultId).reduce<ValidationError[]>(
      (all, resultErrors) => all.concat(resultErrors),
      []
    );
  }

  onAddAnotherResult(isSubmitting = false): void {
    if (isSubmitting) {
      return;
    }
    this.addingResult = true;
    this.focusResultSelect = true;
  }

  // once the removed case or result has left the screen, the focus goes to the next one, or
  // the one before it when it was the last (or the Selected hearings heading if none is left)
  ngAfterViewChecked(): void {
    const pendingFocus = this.pendingFocus;
    if (pendingFocus?.kind === 'hearing') {
      const links = this.removeLinks?.toArray() ?? [];
      if (this.removeLinkIndex(pendingFocus.hearingId) >= 0) {
        return;
      }
      this.pendingFocus = null;
      const link = links[Math.min(pendingFocus.index, links.length - 1)];
      (link ?? this.selectedHearingsHeading)?.nativeElement.focus();
    } else if (pendingFocus?.kind === 'result') {
      const entries = this.resultEntries?.toArray() ?? [];
      if (entries.some(entry => entry.result.id === pendingFocus.resultId)) {
        return;
      }
      this.pendingFocus = null;
      entries[Math.min(pendingFocus.index, entries.length - 1)]?.focusHeading();
    }
  }

  private removeLinkIndex(hearingId: string): number {
    return (this.removeLinks?.toArray() ?? []).findIndex(
      link => link.nativeElement.dataset['hearingId'] === hearingId
    );
  }

  onContinue(canContinue: boolean): void {
    if (canContinue) {
      this.router.navigate(CHECK_YOUR_SELECTION_PATH, { relativeTo: this.route });
    }
  }
}
