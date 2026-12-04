import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PdkAutosuggestLiteComponent, PdkCore, PdkFormFieldComponent } from '@cpp/pdk';
import { BulkResultDefinition, BulkResultDefinitionsStatus } from '../../model';
import {
  filterBulkResultDefinitions,
  toBulkResultDefinitionTitle
} from '../../utils/bulk-result-definitions.helper';

export const BULK_RESULT_SELECT_MESSAGES = {
  LOADING: 'Loading the results you can apply',
  FAILED: 'Sorry, the results you can apply cannot be shown. Try again later',
  NONE: 'There are no results you can apply in bulk on this hearing date'
};

@Component({
  selector: 'bulk-result-select',
  templateUrl: './bulk-result-select.component.html',
  imports: [FormsModule, PdkCore, PdkFormFieldComponent, PdkAutosuggestLiteComponent]
})
export class BulkResultSelectComponent implements OnChanges {
  @Input() resultDefinitions: BulkResultDefinition[] = [];
  @Input() status: BulkResultDefinitionsStatus = 'idle';

  @Output() resultSelected = new EventEmitter<BulkResultDefinition>();

  readonly messages = BULK_RESULT_SELECT_MESSAGES;
  readonly toTitle = toBulkResultDefinitionTitle;

  suggestions: BulkResultDefinition[] = [];
  private typedText = '';

  ngOnChanges(): void {
    this.suggestions = filterBulkResultDefinitions(this.resultDefinitions, this.typedText);
  }

  onInputText(text: string): void {
    this.typedText = text ?? '';
    this.suggestions = filterBulkResultDefinitions(this.resultDefinitions, this.typedText);
  }

  onSelect(resultDefinition: BulkResultDefinition | null): void {
    if (resultDefinition) {
      this.resultSelected.emit(resultDefinition);
    }
  }
}
