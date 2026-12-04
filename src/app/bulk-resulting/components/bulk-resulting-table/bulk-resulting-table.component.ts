import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, NgModel } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  PdkCheckBox,
  PdkCheckboxComponent,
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
  DEFAULT_MAX_BATCH_SIZE
} from '../../model';
import { toSectionHeading } from '../../utils/bulk-resulting.helper';
import { BulkMixedCheckboxDirective } from './mixed-checkbox.directive';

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
    RouterLink,
    BulkMixedCheckboxDirective
  ]
})
export class BulkResultingTableComponent {
  @Input() sections: BulkResultingCourtRoomSection[] = [];
  @Input() selectedHearingIds: string[] = [];
  @Input() allSelected = false;
  @Input() maxSelection = DEFAULT_MAX_BATCH_SIZE;
  @Input() currentPage = 1;
  @Input() pageSize = 100;
  @Input() totalPages = 0;
  // the cases on screen are being shared, so the selection cannot be changed until the
  // service answers
  @Input() selectionLocked = false;

  @Output() toggleHearing = new EventEmitter<HearingSelectionEvent>();
  @Output() toggleSection = new EventEmitter<SectionSelectionEvent>();
  @Output() toggleAll = new EventEmitter<boolean>();
  @Output() pageChange = new EventEmitter<number>();

  readonly columnConfig: BulkResultingColumn[] = [
    { key: 'businessTypeDescription', label: 'Business type' },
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
    return this.selectedHearingIds.length >= this.maxSelection;
  }

  isHearingSelected(hearingId: string): boolean {
    return this.selectedHearingIds.includes(hearingId);
  }

  isHearingDisabled(hearingId: string): boolean {
    return (
      this.selectionLocked || (this.selectionLimitReached && !this.isHearingSelected(hearingId))
    );
  }

  isSectionSelected(section: BulkResultingCourtRoomSection): boolean {
    return section.hearings.every(hearing => this.selectedHearingIds.includes(hearing.id));
  }

  // some, but not all, of the section's cases are selected (by hand, or as many as the cap took)
  isSectionMixed(section: BulkResultingCourtRoomSection): boolean {
    return isPartlySelected(
      section.hearings.map(hearing => hearing.id),
      this.selectedHearingIds
    );
  }

  get isPageMixed(): boolean {
    return isPartlySelected(this.pageHearingIds(), this.selectedHearingIds);
  }

  isSectionDisabled(section: BulkResultingCourtRoomSection): boolean {
    return this.selectionLocked || (this.selectionLimitReached && !this.isSectionSelected(section));
  }

  get isSelectAllDisabled(): boolean {
    return this.selectionLocked || (this.selectionLimitReached && !this.allSelected);
  }

  onToggleHearing(hearingId: string, selected: boolean): void {
    this.toggleHearing.emit({ hearingId, selected });
  }

  onToggleAll(selected: boolean, box: NgModel): void {
    const hearingIds = this.pageHearingIds();
    const takesEveryHearing = this.takesEveryHearing(hearingIds);
    this.toggleAll.emit(selected);
    if (selected && !takesEveryHearing) {
      this.showUnticked(box);
    }
  }

  onToggleSection(section: BulkResultingCourtRoomSection, selected: boolean, box: NgModel): void {
    const hearingIds = section.hearings.map(hearing => hearing.id);
    const takesEveryHearing = this.takesEveryHearing(hearingIds);
    this.toggleSection.emit({ hearingIds, selected });
    if (selected && !takesEveryHearing) {
      this.showUnticked(box);
    }
  }

  private pageHearingIds(): string[] {
    return this.sections.reduce<string[]>(
      (all, section) => all.concat(section.hearings.map(hearing => hearing.id)),
      []
    );
  }

  // whether selecting these hearings stays within the cap, so all of them are selected
  private takesEveryHearing(hearingIds: string[]): boolean {
    const unselected = hearingIds.filter(hearingId => !this.isHearingSelected(hearingId)).length;
    return unselected <= this.maxSelection - this.selectedHearingIds.length;
  }

  /**
   * The cap stopped a select-all from taking every hearing, so the box the user ticked
   * must show unticked again (AC1A, AC1B). Its bound value is still false, so neither
   * ngModel nor the pdk checkbox would repaint it on their own.
   */
  private showUnticked(box: NgModel): void {
    box.viewModel = false;
    box.control.setValue(false, { emitViewToModelChange: false });
    const checkbox = box.valueAccessor as PdkCheckboxComponent;
    checkbox.controlRef().nativeElement.checked = false;
  }
}

function isPartlySelected(hearingIds: string[], selectedHearingIds: string[]): boolean {
  const selectedCount = hearingIds.filter(hearingId =>
    selectedHearingIds.includes(hearingId)
  ).length;
  return selectedCount > 0 && selectedCount < hearingIds.length;
}
