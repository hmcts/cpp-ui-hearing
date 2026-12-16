import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PdkButton, PdkCore, PdkLinkDirective, PdkPanelComponent } from '@cpp/pdk';

@Component({
  selector: 'results-submitted',
  templateUrl: './results-submitted.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PdkCore, PdkButton, PdkLinkDirective, PdkPanelComponent]
})
export class ResultsSubmittedComponent {
  readonly hearingsCount = input.required<number>();
  readonly summaryMessage = input.required<string>();

  readonly resultMoreCases = output<void>();

  onResultMoreCases(): void {
    this.resultMoreCases.emit();
  }
}
