import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkBackLink, PdkCore, PdkGrid, SelectOption } from '@cpp/pdk';
import { groupHearingsIntoSections } from '../utils/bulk-result-enforcement.helper';
import { BulkResultEnforcementStore } from '../state';
import {
  BulkResultEnforcementColumn,
  ResultInformationComponent,
  ResultSelectedHearingsTableComponent
} from '../components';

const PAGE_SIZE = 10;

@Component({
  selector: 'result-selected-hearings-container',
  templateUrl: './result-selected-hearings.container.html',
  imports: [
    PdkGrid,
    PdkCore,
    PdkBackLink,
    ResultSelectedHearingsTableComponent,
    ResultInformationComponent
  ]
})
export class ResultSelectedHearingsContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly store = inject(BulkResultEnforcementStore);

  readonly pageSize = PAGE_SIZE;
  readonly currentPage = signal(1);

  readonly columnConfig: BulkResultEnforcementColumn[] = [
    { key: 'businessType', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offences' }
  ];

  readonly resultOptions: SelectOption<string>[] = [];
  selectedResult: string | null = null;

  readonly totalNumber = computed(
    () => this.store.selectedHearingsWithBusinessTypeDescription().length
  );
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalNumber() / PAGE_SIZE)));
  readonly sections = computed(() => {
    const selectedHearings = this.store.selectedHearingsWithBusinessTypeDescription();
    const currentPage = this.currentPage();
    const pageHearings = selectedHearings.slice(
      (currentPage - 1) * PAGE_SIZE,
      currentPage * PAGE_SIZE
    );
    return groupHearingsIntoSections(pageHearings);
  });

  onPageChange(page: number): void {
    this.currentPage.set(page);
  }

  onRemoveHearing(hearingId: string): void {
    this.store.setHearingsSelection([hearingId], false);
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
