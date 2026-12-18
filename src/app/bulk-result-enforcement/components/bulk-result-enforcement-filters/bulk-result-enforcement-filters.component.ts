import { ChangeDetectionStrategy, Component, OnInit, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import {
  PdkForm,
  PdkGrid,
  PdkCore,
  PdkRadio,
  PdkSelectComponent,
  PdkButton,
  PdkDateInputComponent,
  SelectOption,
  ValidationError
} from '@cpp/pdk';
import { OrganisationUnit, OrganisationUnitAutosuggestComponent } from '@cpp/reference-data';
import { getCPPDate } from '../../../core';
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
    PdkDateInputComponent,
    OrganisationUnitAutosuggestComponent
  ]
})
export class BulkResultEnforcementFiltersComponent implements OnInit {
  readonly initialValues = input.required<BulkResultEnforcementFilters>();
  readonly businessTypeOptions = input<SelectOption<string>[]>([]);

  readonly today = getCPPDate().getCurrentDate();
  private readonly defaultHearingDate = getCPPDate().format(this.today);

  readonly submitForm = output<BulkResultEnforcementFilters>();
  readonly resetFilters = output<void>();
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

  handleResetForm(form: NgForm): void {
    form.reset({ hearingDate: this.defaultHearingDate, courtSession: 'ANY' });
    this.courtroomOptions = [];
    this.resetFilters.emit();
  }
}
