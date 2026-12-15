import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { PdkCore, PdkGrid } from '@cpp/pdk';
import { BulkResultEnforcementStore } from '../state';
import { ResultsSubmittedComponent } from '../components';

@Component({
  selector: 'results-submitted-container',
  templateUrl: './results-submitted.container.html',
  imports: [PdkCore, PdkGrid, ResultsSubmittedComponent]
})
export class ResultsSubmittedContainer {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(BulkResultEnforcementStore);

  readonly hearingsCount = computed(() => this.store.selectedHearingIds().length);

  readonly summaryMessage = computed(() => {
    const entries = this.store.resolvedResultEntries();
    const count = this.hearingsCount();
    const caseWord = count === 1 ? 'case' : 'cases';
    const singleResultLabel = entries.length === 1 ? entries[0].resolvedResultLabel : null;

    const subject = singleResultLabel
      ? `the result '${singleResultLabel}'`
      : 'the selected results';

    return `We are sharing ${subject} for ${count} ${caseWord}. This can take several minutes.`;
  });

  onResultMoreCases(): void {
    this.store.clearHearingsSelection();
    this.store.resetSelectedResults();
    this.store.resetSubmission();
    this.router.navigate(['..'], { relativeTo: this.route });
  }
}
