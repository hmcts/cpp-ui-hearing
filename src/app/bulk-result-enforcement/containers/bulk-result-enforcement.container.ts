import { Component } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PdkButton, PdkCore, PdkGrid, PdkTagComponent, SelectOption } from '@cpp/pdk';
import { AppConfigService } from '../../config';
import {
  BulkResultEnforcementFiltersComponent,
  BulkResultEnforcementTableComponent
} from '../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../components/bulk-result-enforcement-table/bulk-result-enforcement-table.component';
import { BulkResultEnforcementFilters, BulkResultEnforcementVM } from '../model';
import {
  BulkResultEnforcementActions,
  BulkResultEnforcementFeatureState,
  getAllHearingsSelected,
  getBulkResultEnforcementBusinessTypeOptions,
  getBulkResultEnforcementFilters,
  getBulkResultEnforcementVM
} from '../state';

@Component({
  selector: 'bulk-result-enforcement-container',
  templateUrl: './bulk-result-enforcement.container.html',
  imports: [
    AsyncPipe,
    DatePipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkTagComponent,
    BulkResultEnforcementFiltersComponent,
    BulkResultEnforcementTableComponent
  ]
})
export class BulkResultEnforcementContainer {
  readonly filterOptions$: Observable<BulkResultEnforcementFilters>;
  readonly bulkResultEnforcementVM$: Observable<BulkResultEnforcementVM>;
  readonly allSelected$: Observable<boolean>;
  readonly businessTypeOptions$: Observable<SelectOption<string>[]>;

  constructor(
    private store: Store<BulkResultEnforcementFeatureState>,
    private route: ActivatedRoute,
    private router: Router,
    private configService: AppConfigService
  ) {
    this.filterOptions$ = this.store.pipe(select(getBulkResultEnforcementFilters));
    this.bulkResultEnforcementVM$ = this.store.pipe(select(getBulkResultEnforcementVM));
    this.allSelected$ = this.store.pipe(select(getAllHearingsSelected));
    this.businessTypeOptions$ = this.store.pipe(
      select(getBulkResultEnforcementBusinessTypeOptions)
    );
  }

  onSubmitFormFilters(filterOptions: BulkResultEnforcementFilters): void {
    this.store.dispatch(
      BulkResultEnforcementActions.searchBulkResultEnforcement({
        filterOptions: { ...filterOptions, pageNumber: 1 },
        resetSelection: true
      })
    );
  }

  onPageChange(pageNumber: number): void {
    this.filterOptions$.pipe(take(1)).subscribe(filterOptions =>
      this.store.dispatch(
        BulkResultEnforcementActions.searchBulkResultEnforcement({
          filterOptions: { ...filterOptions, pageNumber },
          resetSelection: false
        })
      )
    );
  }

  onToggleHearing({ hearingId, selected }: HearingSelectionEvent): void {
    this.store.dispatch(
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds: [hearingId], selected })
    );
  }

  onToggleSection({ hearingIds, selected }: SectionSelectionEvent): void {
    this.store.dispatch(
      BulkResultEnforcementActions.setHearingsSelection({ hearingIds, selected })
    );
  }

  onToggleAll(selected: boolean): void {
    this.bulkResultEnforcementVM$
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
        this.store.dispatch(
          BulkResultEnforcementActions.setHearingsSelection({ hearingIds, selected })
        )
      );
  }

  get caseAtAGlanceBaseUrl(): string {
    return this.configService.appUrl;
  }

  onResultSelectedCases(): void {
    this.router.navigate(['result-selected-hearings'], { relativeTo: this.route });
  }
}
