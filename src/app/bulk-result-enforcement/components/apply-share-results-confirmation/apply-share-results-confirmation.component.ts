import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PdkBackLink, PdkButton, PdkCore } from '@cpp/pdk';

@Component({
  selector: 'apply-share-results-confirmation',
  templateUrl: './apply-share-results-confirmation.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PdkCore, PdkButton, PdkBackLink]
})
export class ApplyShareResultsConfirmationComponent {
  readonly disabled = input<boolean>(false);

  readonly continueAndShareResults = output<void>();
  readonly back = output<void>();

  onContinueAndShareResults(): void {
    this.continueAndShareResults.emit();
  }

  onBack(): void {
    this.back.emit();
  }
}
