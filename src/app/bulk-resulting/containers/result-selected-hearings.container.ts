import { Component } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { select, Store } from '@ngrx/store';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  PdkButton,
  PdkCore,
  PdkFormFieldComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkPaginationComponent,
  PdkSelectComponent,
  PdkTableComponent,
  PdkTableHeadDirective,
  PdkTableHeaderDirective,
  PdkTableBodyDirective,
  PdkTableRowDirective,
  PdkTableCellDirective,
  SelectOption
} from '@cpp/pdk';
import { BulkResultingCourtRoomSection } from '../model';
import {
  groupHearingsIntoSections,
  sortForDisplay,
  toSectionHeading
} from '../utils/bulk-resulting.helper';
import { BulkResultingActions, BulkResultingFeatureState, getSelectedHearings } from '../state';
import { BulkResultingColumn } from '../components/bulk-resulting-table/bulk-resulting-table.component';

const PAGE_SIZE = 10;

interface ResultSelectedHearingsVM {
  sections: BulkResultingCourtRoomSection[];
  totalNumber: number;
  currentPage: number;
  totalPages: number;
}

@Component({
  selector: 'result-selected-hearings-container',
  templateUrl: './result-selected-hearings.container.html',
  styleUrls: ['./result-selected-hearings.container.scss'],
  imports: [
    AsyncPipe,
    DatePipe,
    FormsModule,
    PdkGrid,
    PdkCore,
    PdkButton,
    PdkFormFieldComponent,
    PdkLinkDirective,
    PdkPaginationComponent,
    PdkSelectComponent,
    PdkTableComponent,
    PdkTableHeadDirective,
    PdkTableHeaderDirective,
    PdkTableBodyDirective,
    PdkTableRowDirective,
    PdkTableCellDirective
  ]
})
export class ResultSelectedHearingsContainer {
  readonly pageSize = PAGE_SIZE;
  readonly vm$: Observable<ResultSelectedHearingsVM>;

  readonly columnConfig: BulkResultingColumn[] = [
    { key: 'businessType', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offences' }
  ];

  readonly resultOptions: SelectOption<string>[] = [];
  selectedResult: string | null = null;

  private readonly currentPage$ = new BehaviorSubject<number>(1);

  constructor(
    private store: Store<BulkResultingFeatureState>,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.vm$ = combineLatest([
      this.store.pipe(select(getSelectedHearings)),
      this.currentPage$
    ]).pipe(
      map(([selection, currentPage]) => {
        // the selection is in the order it was made; group it the way the search screen does
        const selectedHearings = sortForDisplay(selection);
        const totalPages = Math.max(1, Math.ceil(selectedHearings.length / PAGE_SIZE));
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
  }

  sectionHeading(section: BulkResultingCourtRoomSection): string {
    return toSectionHeading(section);
  }

  onPageChange(page: number): void {
    this.currentPage$.next(page);
  }

  onRemoveHearing(hearingId: string): void {
    this.store.dispatch(
      BulkResultingActions.setHearingsSelection({ hearingIds: [hearingId], selected: false })
    );
  }

  onBack(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  onSelectResult(selectedResult: string): void {
    this.selectedResult = selectedResult;
  }

  onAddAnotherResult(): void {}

  onContinue(): void {}
}
