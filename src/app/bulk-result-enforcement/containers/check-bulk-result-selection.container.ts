import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkBackLink, PdkButton, PdkCore, PdkGrid } from '@cpp/pdk';
import { buildCheckResultInformationGroups } from '../utils/bulk-result-enforcement.helper';
import { BulkResultEnforcementStore } from '../state';
import {
  BulkResultDefendantPresenceComponent,
  BulkResultDefendantPresenceOption,
  CheckResultInformationComponent
} from '../components';

@Component({
  selector: 'check-bulk-result-selection-container',
  templateUrl: './check-bulk-result-selection.container.html',
  imports: [
    PdkCore,
    PdkGrid,
    PdkBackLink,
    PdkButton,
    CheckResultInformationComponent,
    BulkResultDefendantPresenceComponent
  ]
})
export class CheckBulkResultSelectionContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(BulkResultEnforcementStore);

  readonly selectedHearingsCount = computed(() => this.store.selectedHearingIds().length);

  readonly resultInformationGroups = computed(() =>
    buildCheckResultInformationGroups(this.store.resolvedResultEntries())
  );

  // 'Not present' is the expected default for bulk enforcement results, since
  // the defendant is almost never present for this kind of hearing.
  readonly defendantPresence = signal<BulkResultDefendantPresenceOption | null>('NOT_PRESENT');

  onDefendantPresenceChange(value: BulkResultDefendantPresenceOption): void {
    this.defendantPresence.set(value);
  }

  onBack(): void {
    this.router.navigate(['..', 'result-selected-hearings'], { relativeTo: this.route });
  }

  onSaveAndShareResults(): void {
    this.router.navigate(['..', 'apply-share-results-confirmation'], { relativeTo: this.route });
  }
}
