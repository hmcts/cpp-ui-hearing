import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output
} from '@angular/core';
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
export class BulkResultSelectComponent implements OnChanges, AfterViewChecked {
  @Input() resultDefinitions: BulkResultDefinition[] = [];
  @Input() status: BulkResultDefinitionsStatus = 'idle';
  // opened by the user (Add another result, or deleting the last result), so the field takes
  // the focus from the control that opened it; until the results load, their message has it
  @Input() autoFocus = false;

  @Output() resultSelected = new EventEmitter<BulkResultDefinition>();

  readonly messages = BULK_RESULT_SELECT_MESSAGES;
  readonly toTitle = toBulkResultDefinitionTitle;

  suggestions: BulkResultDefinition[] = [];
  private typedText = '';
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private fieldFocused = false;
  private focusedMessage: HTMLElement | null = null;

  ngAfterViewChecked(): void {
    if (!this.autoFocus || this.fieldFocused) {
      return;
    }
    const field = this.host.nativeElement.querySelector<HTMLElement>(
      '[data-test-id="bulkResultSelect"] input'
    );
    if (field) {
      this.fieldFocused = true;
      // the focus is taken from the loading message (gone with it when it was replaced), not
      // from somewhere the user has moved to since
      const active = document.activeElement;
      if (
        !this.focusedMessage ||
        active === this.focusedMessage ||
        !active ||
        active === document.body
      ) {
        field.focus();
      }
      return;
    }
    const message = this.host.nativeElement.querySelector<HTMLElement>('[data-focus-message]');
    if (message && message !== this.focusedMessage) {
      this.focusedMessage = message;
      message.focus();
    }
  }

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
