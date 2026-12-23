import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  PdkButton,
  PdkCore,
  PdkGrid,
  PdkNotificationBannerComponent,
  PdkTagComponent
} from '@cpp/pdk';
import { AppConfigService } from '../../config';
import {
  BulkResultEnforcementFiltersComponent,
  BulkResultEnforcementTableComponent
} from '../components';
import {
  HearingSelectionEvent,
  SectionSelectionEvent
} from '../components/bulk-result-enforcement-table/bulk-result-enforcement-table.component';
import { BulkResultEnforcementFilters } from '../model';
import { BulkResultEnforcementStore } from '../state';

@Component({
  selector: 'bulk-result-enforcement-container',
  templateUrl: './bulk-result-enforcement.container.html',
  imports: [
    DatePipe,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkTagComponent,
    PdkNotificationBannerComponent,
    BulkResultEnforcementFiltersComponent,
    BulkResultEnforcementTableComponent
  ]
})
export class BulkResultEnforcementContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly configService = inject(AppConfigService);

  readonly store = inject(BulkResultEnforcementStore);

  onSubmitFormFilters(filterOptions: BulkResultEnforcementFilters): void {
    this.store.search({
      filterOptions: { ...filterOptions, pageNumber: 1 },
      resetSelection: true
    });
    this.store.resetSelectedResults();
  }

  onResetFilters(): void {
    this.store.resetSearch();
    this.store.resetSelectedResults();
  }

  onPageChange(pageNumber: number): void {
    this.store.search({
      filterOptions: { ...this.store.filterOptions(), pageNumber },
      resetSelection: false
    });
  }

  onToggleHearing({ hearingId, selected }: HearingSelectionEvent): void {
    this.store.setHearingsSelection([hearingId], selected, this.store.maxSelection());
  }

  onToggleSection({ hearingIds, selected }: SectionSelectionEvent): void {
    this.store.setHearingsSelection(hearingIds, selected, this.store.maxSelection());
  }

  onToggleAll(selected: boolean): void {
    const hearingIds = this.store
      .vm()
      .sections.reduce<string[]>(
        (ids, section) => ids.concat(section.hearings.map(hearing => hearing.id)),
        []
      );
    this.store.setHearingsSelection(hearingIds, selected, this.store.maxSelection());
  }

  get caseAtAGlanceBaseUrl(): string {
    return this.configService.appUrl;
  }

  get maxSelection(): number {
    return this.store.maxSelection();
  }

  onResultSelectedCases(): void {
    this.router.navigate(['result-selected-hearings'], { relativeTo: this.route });
  }
}
