import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
  PdkTableCellDirective,
  PdkTagComponent
} from '@cpp/pdk';
import {
  BulkResultingCourtRoomSection,
  BulkResultingHearing,
  MAX_BULK_RESULTING_SELECTION
} from '../../model';
import { toSectionHeading } from '../../utils/bulk-resulting.helper';

export interface HearingSelectionEvent {
  hearingId: string;
  selected: boolean;
}

export interface SectionSelectionEvent {
  hearingIds: string[];
  selected: boolean;
}

export interface BulkResultingColumn {
  key: keyof BulkResultingHearing;
  label: string;
}

@Component({
  selector: 'bulk-resulting-table',
  templateUrl: './bulk-resulting-table.component.html',
  styleUrls: ['./bulk-resulting-table.component.scss'],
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
    PdkTableCellDirective,
    PdkTagComponent,
    RouterLink
  ]
})
export class BulkResultingTableComponent {
  @Input() sections: BulkResultingCourtRoomSection[] = [];
  @Input() selectedHearingIds: string[] = [];
  @Input() allSelected = false;
  @Input() currentPage = 1;
  @Input() pageSize = 100;
  @Input() totalPages = 0;

  @Output() toggleHearing = new EventEmitter<HearingSelectionEvent>();
  @Output() toggleSection = new EventEmitter<SectionSelectionEvent>();
  @Output() toggleAll = new EventEmitter<boolean>();
  @Output() pageChange = new EventEmitter<number>();

  readonly columnConfig: BulkResultingColumn[] = [
    { key: 'businessType', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant name' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offence' }
  ];

  sectionHeading(section: BulkResultingCourtRoomSection): string {
    return toSectionHeading(section);
  }

  onPageChange(page: number): void {
    this.pageChange.emit(page);
  }

  get selectionLimitReached(): boolean {
    return this.selectedHearingIds.length >= MAX_BULK_RESULTING_SELECTION;
  }

  isHearingSelected(hearingId: string): boolean {
    return this.selectedHearingIds.includes(hearingId);
  }

  isHearingDisabled(hearingId: string): boolean {
    return this.selectionLimitReached && !this.isHearingSelected(hearingId);
  }

  isSectionSelected(section: BulkResultingCourtRoomSection): boolean {
    return section.hearings.every(hearing => this.selectedHearingIds.includes(hearing.id));
  }

  isSectionDisabled(section: BulkResultingCourtRoomSection): boolean {
    return this.selectionLimitReached && !this.isSectionSelected(section);
  }

  get isSelectAllDisabled(): boolean {
    return this.selectionLimitReached && !this.allSelected;
  }

  onToggleHearing(hearingId: string, selected: boolean): void {
    this.toggleHearing.emit({ hearingId, selected });
  }

  onToggleSection(section: BulkResultingCourtRoomSection, selected: boolean): void {
    this.toggleSection.emit({
      hearingIds: section.hearings.map(hearing => hearing.id),
      selected
    });
  }
}
