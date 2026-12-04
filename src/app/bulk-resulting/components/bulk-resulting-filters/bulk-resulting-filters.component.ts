import { ChangeDetectionStrategy, Component, OnInit, model, output } from '@angular/core';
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
import { RotaBusinessTypeSelectComponent } from '@cpp/reference-data';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { HearingDateRangeValidator, HEARING_DATE_RANGE_WEEKS } from '../../../shared/validators';
import { getCPPDate } from '../../../core';
import { BulkResultingFilters } from '../../model';

@Component({
  selector: 'bulk-resulting-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bulk-resulting-filters.component.html',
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
    HearingDateRangeValidator,
    OrganisationUnitAutosuggestComponent,
    RotaBusinessTypeSelectComponent
  ]
})
export class BulkResultingFiltersComponent implements OnInit {
  readonly initialValues = model.required<BulkResultingFilters>();

  readonly submitForm = output<BulkResultingFilters>();
  readonly errors = output<ValidationError[] | null>();

  courtroomOptions: SelectOption<string>[] = [];
  readonly courtSessionOptions: SelectOption<BulkResultingFilters['courtSession']>[] = [
    { value: 'ANY', label: 'Any' },
    { value: 'AM', label: 'AM' },
    { value: 'PM', label: 'PM' },
    { value: 'AD', label: 'All day' }
  ];

  private readonly cppDate = getCPPDate();
  readonly minHearingDate = this.cppDate.format(this.cppDate.getCurrentDate());
  readonly maxHearingDate = this.cppDate.format(
    this.cppDate.add(this.cppDate.getCurrentDate(), HEARING_DATE_RANGE_WEEKS, 'week')
  );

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

  handleSubmitForm(values: BulkResultingFilters): void {
    this.submitForm.emit({
      ...values,
      courtSession: values.courtSession ?? 'ANY'
    });
  }
}
