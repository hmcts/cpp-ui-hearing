import { Component, OnInit } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { combineLatest, Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import {
  PdkAlertComponent,
  PdkButton,
  PdkCore,
  PdkErrorSummaryComponent,
  PdkGrid,
  PdkNotificationBannerComponent,
  PdkTagComponent,
  ValidationError
} from '@cpp/pdk';
import { BulkResultingFiltersComponent, BulkResultingTableComponent } from '../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../components/bulk-resulting-table/bulk-resulting-table.component';
import { BulkResultingFilters, BulkResultingVM } from '../model';
import {
  BulkResultingActions,
  BulkResultingFeatureState,
  getAllHearingsSelected,
  getBulkResultingFilters,
  getBulkResultingVM,
  getHasSearched,
  getIsJourneySubmitting
} from '../state';

@Component({
  selector: 'bulk-resulting-container',
  templateUrl: './bulk-resulting.container.html',
  imports: [
    AsyncPipe,
    DatePipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkTagComponent,
    PdkAlertComponent,
    PdkErrorSummaryComponent,
    PdkNotificationBannerComponent,
    BulkResultingFiltersComponent,
    BulkResultingTableComponent
  ]
})
export class BulkResultingContainer implements OnInit {
  readonly filterOptions$: Observable<BulkResultingFilters>;
  readonly bulkResultingVM$: Observable<BulkResultingVM>;
  readonly allSelected$: Observable<boolean>;
  // the selection is being shared, so it cannot be changed until the service answers
  readonly isJourneySubmitting$: Observable<boolean>;
  validationErrors: ValidationError[] = [];

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.filterOptions$ = this.store.pipe(select(getBulkResultingFilters));
    this.bulkResultingVM$ = this.store.pipe(select(getBulkResultingVM));
    this.allSelected$ = this.store.pipe(select(getAllHearingsSelected));
    this.isJourneySubmitting$ = this.store.pipe(select(getIsJourneySubmitting));
  }

  ngOnInit(): void {
    this.store.dispatch(BulkResultingActions.loadBulkResultingConfig());

    // coming back to the screen refreshes the last search, so cases resulted since then
    // drop out and the in-flight count is current; the selection is kept
    combineLatest([this.store.pipe(select(getHasSearched)), this.filterOptions$])
      .pipe(take(1))
      .subscribe(([hasSearched, filterOptions]) => {
        if (hasSearched && filterOptions?.courtCentre && filterOptions.hearingDate) {
          this.store.dispatch(
            BulkResultingActions.searchBulkResulting({ filterOptions, resetSelection: false })
          );
        }
      });
  }

  onSubmitFormFilters(filterOptions: BulkResultingFilters): void {
    this.store.dispatch(
      BulkResultingActions.searchBulkResulting({
        filterOptions: { ...filterOptions, pageNumber: 1 },
        resetSelection: true
      })
    );
  }

  onResetFilters(): void {
    this.validationErrors = [];
    this.store.dispatch(BulkResultingActions.resetBulkResulting());
  }

  onValidationErrors(errors: ValidationError[] | null): void {
    this.validationErrors = errors ?? [];
  }

  // a page of the search on screen; none is asked for while a search for new filters is unanswered
  onPageChange(pageNumber: number): void {
    combineLatest([this.filterOptions$, this.bulkResultingVM$])
      .pipe(take(1))
      .subscribe(([filterOptions, vm]) => {
        if (vm.isSearching) {
          return;
        }
        this.store.dispatch(
          BulkResultingActions.searchBulkResulting({
            filterOptions: { ...filterOptions, pageNumber },
            resetSelection: false
          })
        );
      });
  }

  onToggleHearing({ hearingId, selected }: HearingSelectionEvent): void {
    this.store.dispatch(
      BulkResultingActions.setHearingsSelection({ hearingIds: [hearingId], selected })
    );
  }

  onToggleSection({ hearingIds, selected }: SectionSelectionEvent): void {
    this.store.dispatch(BulkResultingActions.setHearingsSelection({ hearingIds, selected }));
  }

  onToggleAll(selected: boolean): void {
    this.bulkResultingVM$
      .pipe(
        take(1),
        map(vm =>
          vm.sections.reduce<string[]>(
            (hearingIds, section) => hearingIds.concat(section.hearings.map(hearing => hearing.id)),
            []
          )
        )
      )
      .subscribe(hearingIds =>
        this.store.dispatch(BulkResultingActions.setHearingsSelection({ hearingIds, selected }))
      );
  }

  onResultSelectedCases(): void {
    this.router.navigate(['result-selected-hearings'], { relativeTo: this.route });
  }
}
