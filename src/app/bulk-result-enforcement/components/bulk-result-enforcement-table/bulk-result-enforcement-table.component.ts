import { Component, input, output } from '@angular/core';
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
import { BulkResultEnforcementCourtRoomSection, BulkResultEnforcementHearing } from '../../model';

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
    RouterLink,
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
  ]
})
export class BulkResultEnforcementTableComponent {
  sections = input<BulkResultEnforcementCourtRoomSection[]>([]);
  selectedHearingIds = input<string[]>([]);
  allSelected = input(false);
  currentPage = input(1);
  pageSize = input(100);
  totalPages = input(0);
  caseAtAGlanceBaseUrl = input('');
  maxSelection = input(100);

  toggleHearing = output<HearingSelectionEvent>();
  toggleSection = output<SectionSelectionEvent>();
  toggleAll = output<boolean>();
  pageChange = output<number>();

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
    return `${this.caseAtAGlanceBaseUrl()}/prosecution-casefile/case-at-a-glance/${caseId}`;
  }

  get selectionLimitReached(): boolean {
    return this.selectedHearingIds().length >= this.maxSelection();
  }

  isHearingSelected(hearingId: string): boolean {
    return this.selectedHearingIds().includes(hearingId);
  }

  isHearingDisabled(hearingId: string): boolean {
    return this.selectionLimitReached && !this.isHearingSelected(hearingId);
  }

  isSectionSelected(section: BulkResultEnforcementCourtRoomSection): boolean {
    return section.hearings.every(hearing => this.selectedHearingIds().includes(hearing.id));
  }

  isSectionDisabled(section: BulkResultEnforcementCourtRoomSection): boolean {
    return this.selectionLimitReached && !this.isSectionSelected(section);
  }

  get isSelectAllDisabled(): boolean {
    return this.selectionLimitReached && !this.allSelected();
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
