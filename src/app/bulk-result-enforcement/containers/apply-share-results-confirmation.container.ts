import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkAlertComponent, PdkCore, PdkGrid } from '@cpp/pdk';
import { BulkResultEnforcementStore } from '../state';
import { ApplyShareResultsConfirmationComponent } from '../components';

@Component({
  selector: 'apply-share-results-confirmation-container',
  templateUrl: './apply-share-results-confirmation.container.html',
  imports: [PdkCore, PdkGrid, PdkAlertComponent, ApplyShareResultsConfirmationComponent]
})
export class ApplyShareResultsConfirmationContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(BulkResultEnforcementStore);

  constructor() {
    effect(() => {
      if (this.store.lastSubmission()) {
        this.router.navigate(['..', 'results-submitted'], { relativeTo: this.route });
      }
    });
  }

  onBack(): void {
    this.router.navigate(['..', 'check-result-selection'], { relativeTo: this.route });
  }

  onContinueAndShareResults(): void {
    this.store.submitBatch();
  }
}
