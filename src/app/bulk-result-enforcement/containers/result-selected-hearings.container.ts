import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkBackLink, PdkCore, PdkErrorSummaryComponent, PdkGrid, ValidationError } from '@cpp/pdk';
import { groupHearingsIntoSections } from '../utils/bulk-result-enforcement.helper';
import { BulkResultEnforcementStore } from '../state';
import {
  BulkResultEnforcementColumn,
  CapturedResultPrompts,
  FindAvailableHearingEvent,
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
    PdkErrorSummaryComponent,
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
  readonly errors = signal<ValidationError[] | null>(null);

  readonly columnConfig: BulkResultEnforcementColumn[] = [
    { key: 'businessType', label: 'Business type' },
    { key: 'defendantName', label: 'Defendant' },
    { key: 'dateOfBirth', label: 'Date of birth' },
    { key: 'accountNumber', label: 'Account number' },
    { key: 'urn', label: 'URN' },
    { key: 'offences', label: 'Offences' }
  ];

  readonly resultOptions = computed(() => this.store.resultDefinitionOptions());
  readonly results = computed(() => this.store.resolvedResultEntries());
  readonly canContinue = computed(() => this.store.canContinue());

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
    this.store.setHearingsSelection([hearingId], false, this.store.maxSelection());
  }

  onBack(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  onResultInformationErrors(errors: ValidationError[] | null): void {
    this.errors.set(errors);
  }

  onSelectResult(id: string, shortCode: string): void {
    this.store.selectResult(id, shortCode, this.store.filterOptions().hearingDate);
  }

  onDeleteResult(id: string): void {
    this.store.removeResult(id);
  }

  onAddAnotherResult(): void {
    this.store.addResult();
  }

  onFindAvailableHearing({ id, path, capturedResults }: FindAvailableHearingEvent): void {
    this.persistCapturedResultPrompts(capturedResults);
    this.store.setPendingAllocateHearingTarget({ id, path });
    this.router.navigate(['..', 'court-selection'], { relativeTo: this.route });
  }

  onContinue(capturedResults: CapturedResultPrompts[]): void {
    this.persistCapturedResultPrompts(capturedResults);
    this.router.navigate(['..', 'check-result-selection'], { relativeTo: this.route });
  }

  private persistCapturedResultPrompts(capturedResults: CapturedResultPrompts[]): void {
    capturedResults.forEach(({ id, resultPrompts, unfinishedResultPrompts, children }) => {
      this.store.setResultPrompts(id, resultPrompts, [], unfinishedResultPrompts);
      children.forEach(child =>
        this.store.setResultPrompts(
          id,
          child.resultPrompts,
          child.path,
          child.unfinishedResultPrompts
        )
      );
    });
  }
}
