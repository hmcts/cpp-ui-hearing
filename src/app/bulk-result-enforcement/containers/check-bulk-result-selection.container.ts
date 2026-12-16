import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkBackLink, PdkButton, PdkCore, PdkGrid } from '@cpp/pdk';
import { AttendanceTypeEnum } from '../../core';
import { buildCheckResultInformationGroups } from '../utils/bulk-result-enforcement.helper';
import { BulkResultEnforcementStore } from '../state';
import {
  BulkResultDefendantPresenceComponent,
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
  readonly store = inject(BulkResultEnforcementStore);

  readonly selectedHearingsCount = computed(() => this.store.selectedHearingIds().length);

  readonly resultInformationGroups = computed(() =>
    buildCheckResultInformationGroups(this.store.resolvedResultEntries())
  );

  onDefendantPresenceChange(value: AttendanceTypeEnum): void {
    this.store.setAttendanceType(value);
  }

  onBack(): void {
    this.router.navigate(['..', 'result-selected-hearings'], { relativeTo: this.route });
  }

  onSaveAndShareResults(): void {
    this.router.navigate(['..', 'apply-share-results-confirmation'], { relativeTo: this.route });
  }
}
