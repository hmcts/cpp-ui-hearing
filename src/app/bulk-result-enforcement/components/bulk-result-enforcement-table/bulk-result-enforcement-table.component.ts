import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  PdkCheckBox,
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
import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementHearing,
  MAX_BULK_RESULT_ENFORCEMENT_SELECTION
} from '../../model';

export interface HearingSelectionEvent {
  hearingId: string;
  selected: boolean;
}

export interface SectionSelectionEvent {
  hearingIds: string[];
  selected: boolean;
}

export interface BulkResultEnforcementColumn {
  key: keyof BulkResultEnforcementHearing;
  label: string;
}

@Component({
  selector: 'bulk-result-enforcement-table',
  templateUrl: './bulk-result-enforcement-table.component.html',
  styleUrls: ['./bulk-result-enforcement-table.component.scss'],
  imports: [
    DatePipe,
    FormsModule,
    PdkCheckBox,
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
export class BulkResultEnforcementTableComponent {
  @Input() sections: BulkResultEnforcementCourtRoomSection[] = [];
  @Input() selectedHearingIds: string[] = [];
  @Input() allSelected = false;
  @Input() currentPage = 1;
  @Input() pageSize = 100;
  @Input() totalPages = 0;
  @Input() caseAtAGlanceBaseUrl = '';

  @Output() toggleHearing = new EventEmitter<HearingSelectionEvent>();
  @Output() toggleSection = new EventEmitter<SectionSelectionEvent>();
  @Output() toggleAll = new EventEmitter<boolean>();
  @Output() pageChange = new EventEmitter<number>();

  readonly columnConfig: BulkResultEnforcementColumn[] = [
    { key: 'businessType', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant name' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offences' }
  ];

  onPageChange(page: number): void {
    this.pageChange.emit(page);
  }

  caseAtAGlanceUrl(caseId: string): string {
    return `${this.caseAtAGlanceBaseUrl}/prosecution-casefile/case-at-a-glance/${caseId}`;
  }

  get selectionLimitReached(): boolean {
    return this.selectedHearingIds.length >= MAX_BULK_RESULT_ENFORCEMENT_SELECTION;
  }

  isHearingSelected(hearingId: string): boolean {
    return this.selectedHearingIds.includes(hearingId);
  }

  isHearingDisabled(hearingId: string): boolean {
    return this.selectionLimitReached && !this.isHearingSelected(hearingId);
  }

  isSectionSelected(section: BulkResultEnforcementCourtRoomSection): boolean {
    return section.hearings.every(hearing => this.selectedHearingIds.includes(hearing.id));
  }

  isSectionDisabled(section: BulkResultEnforcementCourtRoomSection): boolean {
    return this.selectionLimitReached && !this.isSectionSelected(section);
  }

  get isSelectAllDisabled(): boolean {
    return this.selectionLimitReached && !this.allSelected;
  }

  onToggleHearing(hearingId: string, selected: boolean): void {
    this.toggleHearing.emit({ hearingId, selected });
  }

  onToggleSection(section: BulkResultEnforcementCourtRoomSection, selected: boolean): void {
    this.toggleSection.emit({
      hearingIds: section.hearings.map(hearing => hearing.id),
      selected
    });
  }
}
