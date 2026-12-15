import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkCore, PdkGrid } from '@cpp/pdk';
import { ApplyShareResultsConfirmationComponent } from '../components';

@Component({
  selector: 'apply-share-results-confirmation-container',
  templateUrl: './apply-share-results-confirmation.container.html',
  imports: [PdkCore, PdkGrid, ApplyShareResultsConfirmationComponent]
})
export class ApplyShareResultsConfirmationContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  onBack(): void {
    this.router.navigate(['..', 'check-result-selection'], { relativeTo: this.route });
  }

  onContinueAndShareResults(): void {
    // Saving and sharing the result to the selected hearings is not yet implemented.
  }
}
