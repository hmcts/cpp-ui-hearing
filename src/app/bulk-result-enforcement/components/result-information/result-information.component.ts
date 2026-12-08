import { Component, EventEmitter, Input, Output } from '@angular/core';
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
  @Input() resultOptions: SelectOption<string>[] = [];
  @Input() selectedResult: string | null = null;

  @Output() selectResult = new EventEmitter<string>();
  @Output() addAnotherResult = new EventEmitter<void>();
  @Output() continueClicked = new EventEmitter<void>();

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
