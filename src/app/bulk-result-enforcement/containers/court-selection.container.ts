import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { OrganisationUnit } from '@cpp/reference-data';
import { JurisdictionType } from '../../core';
import { CourtSelectionComponent } from '../../results/hearing-details/court-selection/court-selection.component';
import { BulkResultEnforcementStore } from '../state';

@Component({
  selector: 'court-selection-container',
  templateUrl: './court-selection.container.html',
  imports: [CourtSelectionComponent]
})
export class CourtSelectionContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(BulkResultEnforcementStore);

  readonly jurisdictionType: JurisdictionType = 'MAGISTRATES';
  readonly backUrl = ['..', 'result-selected-hearings'];

  onCourtSelected(courtCentre: OrganisationUnit): void {
    this.store.setSelectedCourtCentre(courtCentre);
    this.store.resetHearingSlots();
    this.router.navigate(['..', 'allocate-hearing'], { relativeTo: this.route });
  }
}
