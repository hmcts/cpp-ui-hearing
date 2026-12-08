import { ChangeDetectionStrategy, Component, OnInit, input, model, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  PdkForm,
  PdkGrid,
  PdkCore,
  PdkRadio,
  PdkSelectComponent,
  PdkButton,
  SelectOption,
  ValidationError
} from '@cpp/pdk';
import { OrganisationUnit, OrganisationUnitAutosuggestComponent } from '@cpp/reference-data';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { BulkResultEnforcementFilters } from '../../model';

@Component({
  selector: 'bulk-result-enforcement-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bulk-result-enforcement-filters.component.html',
  imports: [
    FormsModule,
    DatePipe,
    PdkForm,
    PdkGrid,
    PdkCore,
    PdkRadio,
    PdkSelectComponent,
    PdkButton,
    DatePickerComponent,
    OrganisationUnitAutosuggestComponent
  ]
})
export class BulkResultEnforcementFiltersComponent implements OnInit {
  readonly initialValues = model.required<BulkResultEnforcementFilters>();
  readonly businessTypeOptions = input<SelectOption<string>[]>([]);

  readonly submitForm = output<BulkResultEnforcementFilters>();
  readonly errors = output<ValidationError[] | null>();

  courtroomOptions: SelectOption<string>[] = [];
  readonly courtSessionOptions: SelectOption<BulkResultEnforcementFilters['courtSession']>[] = [
    { value: 'ANY', label: 'Any' },
    { value: 'AM', label: 'AM' },
    { value: 'PM', label: 'PM' },
    { value: 'AD', label: 'All day' }
  ];

  ngOnInit(): void {
    const courtCentre = this.initialValues().courtCentre;
    if (courtCentre) {
      this.handleCourtCentreChange(courtCentre);
    }
  }

  handleCourtCentreChange(courtCentre: OrganisationUnit): void {
    this.courtroomOptions =
      courtCentre?.courtrooms?.map(courtroom => ({
        value: courtroom.id,
        label: courtroom.courtroomName
      })) ?? [];
  }

  handleSubmitForm(values: BulkResultEnforcementFilters): void {
    this.submitForm.emit({
      ...values,
      courtSession: values.courtSession ?? 'ANY'
    });
  }
}
