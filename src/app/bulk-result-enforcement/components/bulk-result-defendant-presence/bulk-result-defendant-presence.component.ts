import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PdkFormFieldComponent, PdkRadioGroupComponent, SelectOption } from '@cpp/pdk';

export type BulkResultDefendantPresenceOption = 'IN_PERSON' | 'BY_VIDEO' | 'NOT_PRESENT';

const OPTIONS: SelectOption<BulkResultDefendantPresenceOption>[] = [
  {
    value: 'IN_PERSON',
    label: 'In person (if produced from prison, check custody establishment is recorded correctly)'
  },
  { value: 'BY_VIDEO', label: 'By video link (check custody establishment is recorded correctly)' },
  { value: 'NOT_PRESENT', label: 'Not present' }
];

@Component({
  selector: 'bulk-result-defendant-presence',
  templateUrl: './bulk-result-defendant-presence.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PdkFormFieldComponent, PdkRadioGroupComponent]
})
export class BulkResultDefendantPresenceComponent {
  readonly selectedOption = input<BulkResultDefendantPresenceOption | null>(null);
  readonly selectedOptionChange = output<BulkResultDefendantPresenceOption>();

  readonly options = OPTIONS;

  onSelectedOptionChange(value: BulkResultDefendantPresenceOption): void {
    this.selectedOptionChange.emit(value);
  }
}
