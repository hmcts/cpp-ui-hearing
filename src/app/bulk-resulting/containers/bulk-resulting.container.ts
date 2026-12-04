import { Component } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PdkButton, PdkCore, PdkGrid, PdkTagComponent } from '@cpp/pdk';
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
  getBulkResultingVM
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
    BulkResultingFiltersComponent,
    BulkResultingTableComponent
  ]
})
export class BulkResultingContainer {
  readonly filterOptions$: Observable<BulkResultingFilters>;
  readonly bulkResultingVM$: Observable<BulkResultingVM>;
  readonly allSelected$: Observable<boolean>;

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.filterOptions$ = this.store.pipe(select(getBulkResultingFilters));
    this.bulkResultingVM$ = this.store.pipe(select(getBulkResultingVM));
    this.allSelected$ = this.store.pipe(select(getAllHearingsSelected));
  }

  onSubmitFormFilters(filterOptions: BulkResultingFilters): void {
    this.store.dispatch(
      BulkResultingActions.searchBulkResulting({
        filterOptions: { ...filterOptions, pageNumber: 1 },
        resetSelection: true
      })
    );
  }

  onPageChange(pageNumber: number): void {
    this.filterOptions$.pipe(take(1)).subscribe(filterOptions =>
      this.store.dispatch(
        BulkResultingActions.searchBulkResulting({
          filterOptions: { ...filterOptions, pageNumber },
          resetSelection: false
        })
      )
    );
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
