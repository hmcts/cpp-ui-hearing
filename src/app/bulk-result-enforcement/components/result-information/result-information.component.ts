import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PdkButton,
  PdkCore,
  PdkFormFieldComponent,
  PdkSelectComponent,
  SelectOption
} from '@cpp/pdk';

@Component({
  selector: 'result-information',
  templateUrl: './result-information.component.html',
  imports: [FormsModule, PdkCore, PdkButton, PdkFormFieldComponent, PdkSelectComponent]
})
export class ResultInformationComponent {
  resultOptions = input<SelectOption<string>[]>([]);
  selectedResult = input<string | null>(null);

  selectResult = output<string>();
  addAnotherResult = output<void>();
  continueClicked = output<void>();

  onSelectResult(selectedResult: string): void {
    this.selectResult.emit(selectedResult);
  }

  onAddAnotherResult(): void {
    this.addAnotherResult.emit();
  }

  onContinue(): void {
    this.continueClicked.emit();
  }
}
