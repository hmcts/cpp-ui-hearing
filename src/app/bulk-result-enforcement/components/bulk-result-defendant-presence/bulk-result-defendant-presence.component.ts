import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PdkCore, PdkFormFieldComponent, PdkRadioGroupComponent, SelectOption } from '@cpp/pdk';
import { AttendanceTypeEnum } from '../../../core';

const OPTIONS: SelectOption<AttendanceTypeEnum>[] = [
  {
    value: AttendanceTypeEnum.IN_PERSON,
    label: 'In person (if produced from prison, check custody establishment is recorded correctly)'
  },
  {
    value: AttendanceTypeEnum.BY_VIDEO,
    label: 'By video link (check custody establishment is recorded correctly)'
  },
  { value: AttendanceTypeEnum.NOT_PRESENT, label: 'Not present' }
];

@Component({
  selector: 'bulk-result-defendant-presence',
  templateUrl: './bulk-result-defendant-presence.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, PdkCore, PdkFormFieldComponent, PdkRadioGroupComponent]
})
export class BulkResultDefendantPresenceComponent {
  readonly selectedOption = input<AttendanceTypeEnum | null>(null);
  readonly selectedOptionChange = output<AttendanceTypeEnum>();

  readonly options = OPTIONS;

  onSelectedOptionChange(value: AttendanceTypeEnum): void {
    this.selectedOptionChange.emit(value);
  }
}
