import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  PdkCore,
  PdkLinkDirective,
  PdkPaginationComponent,
  PdkTableComponent,
  PdkTableHeadDirective,
  PdkTableHeaderDirective,
  PdkTableBodyDirective,
  PdkTableRowDirective,
  PdkTableCellDirective,
  PdkTagComponent
} from '@cpp/pdk';
import { BulkResultEnforcementCourtRoomSection } from '../../model';
import { BulkResultEnforcementColumn } from '../bulk-result-enforcement-table/bulk-result-enforcement-table.component';

@Component({
  selector: 'result-selected-hearings-table',
  templateUrl: './result-selected-hearings-table.component.html',
  styleUrls: ['./result-selected-hearings-table.component.scss'],
  imports: [
    DatePipe,
    RouterLink,
    PdkCore,
    PdkLinkDirective,
    PdkPaginationComponent,
    PdkTableComponent,
    PdkTableHeadDirective,
    PdkTableHeaderDirective,
    PdkTableBodyDirective,
    PdkTableRowDirective,
    PdkTableCellDirective,
    PdkTagComponent
  ]
})
export class ResultSelectedHearingsTableComponent {
  columnConfig = input<BulkResultEnforcementColumn[]>([]);
  sections = input<BulkResultEnforcementCourtRoomSection[]>([]);
  currentPage = input(1);
  pageSize = input(10);
  totalPages = input(0);
  totalNumber = input(0);

  removeHearing = output<string>();
  pageChange = output<number>();

  onRemoveHearing(hearingId: string): void {
    this.removeHearing.emit(hearingId);
  }

  onPageChange(page: number): void {
    this.pageChange.emit(page);
  }
}
