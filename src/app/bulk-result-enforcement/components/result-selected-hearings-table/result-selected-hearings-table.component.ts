import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  PdkCore,
  PdkLinkDirective,
  PdkPaginationComponent,
  PdkTableComponent,
  PdkTableHeadDirective,
  PdkTableHeaderDirective,
  PdkTableBodyDirective,
  PdkTableRowDirective,
  PdkTableCellDirective
} from '@cpp/pdk';
import { BulkResultEnforcementCourtRoomSection } from '../../model';
import { BulkResultEnforcementColumn } from '../bulk-result-enforcement-table/bulk-result-enforcement-table.component';

@Component({
  selector: 'result-selected-hearings-table',
  templateUrl: './result-selected-hearings-table.component.html',
  styleUrls: ['./result-selected-hearings-table.component.scss'],
  imports: [
    DatePipe,
    PdkCore,
    PdkLinkDirective,
    PdkPaginationComponent,
    PdkTableComponent,
    PdkTableHeadDirective,
    PdkTableHeaderDirective,
    PdkTableBodyDirective,
    PdkTableRowDirective,
    PdkTableCellDirective
  ]
})
export class ResultSelectedHearingsTableComponent {
  @Input() columnConfig: BulkResultEnforcementColumn[] = [];
  @Input() sections: BulkResultEnforcementCourtRoomSection[] = [];
  @Input() currentPage = 1;
  @Input() pageSize = 10;
  @Input() totalPages = 0;
  @Input() totalNumber = 0;

  @Output() removeHearing = new EventEmitter<string>();
  @Output() pageChange = new EventEmitter<number>();

  onRemoveHearing(hearingId: string): void {
    this.removeHearing.emit(hearingId);
  }

  onPageChange(page: number): void {
    this.pageChange.emit(page);
  }
}
