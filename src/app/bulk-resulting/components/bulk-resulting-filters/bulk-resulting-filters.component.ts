import { ChangeDetectionStrategy, Component, OnInit, model, output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import {
  ErrorMessageConfig,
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
import {
  OrganisationUnit,
  OrganisationUnitAutosuggestComponent,
  RotaBusinessType
} from '@cpp/reference-data';
import { RotaBusinessTypeSelectComponent } from '@cpp/reference-data';
import { getCPPDate } from '../../../core';
import { BULK_RESULTING_BUSINESS_TYPE_CODES, BulkResultingFilters } from '../../model';
import { HearingDateNotInFutureValidator } from '../../validators/hearing-date-not-in-future.validator';

export const HEARING_DATE_ERROR_MESSAGES: ErrorMessageConfig[] = [
  { rule: 'required', message: 'Enter a hearing date' },
  { rule: 'dateFormat', message: 'Hearing date must be a real date' },
  { rule: 'dateExists', message: 'Hearing date must be a real date' },
  { rule: 'hearingDateInFuture', message: 'Hearing date must be today or in the past' }
];

@Component({
  selector: 'bulk-resulting-filters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bulk-resulting-filters.component.html',
  imports: [
    FormsModule,
    PdkForm,
    PdkGrid,
    PdkCore,
    PdkRadio,
    PdkSelectComponent,
    PdkButton,
    PdkDateInputComponent,
    HearingDateNotInFutureValidator,
    OrganisationUnitAutosuggestComponent,
    RotaBusinessTypeSelectComponent
  ]
})
export class BulkResultingFiltersComponent implements OnInit {
  readonly initialValues = model.required<BulkResultingFilters>();

  readonly submitForm = output<BulkResultingFilters>();
  readonly resetFilters = output<void>();
  readonly errors = output<ValidationError[] | null>();

  courtroomOptions: SelectOption<string>[] = [];
  readonly courtSessionOptions: SelectOption<BulkResultingFilters['courtSession']>[] = [
    { value: 'ANY', label: 'Any' },
    { value: 'AM', label: 'AM' },
    { value: 'PM', label: 'PM' },
    { value: 'AD', label: 'All day' }
  ];
  readonly hearingDateErrorMessages = HEARING_DATE_ERROR_MESSAGES;

  private readonly cppDate = getCPPDate();
  // the picker offers today or earlier; any past date may be searched
  readonly maxHearingDate = this.cppDate.format(this.cppDate.getCurrentDate());

  // only the business types the service accepts are offered
  readonly isBulkBusinessType = (businessType?: RotaBusinessType): boolean =>
    !!businessType && BULK_RESULTING_BUSINESS_TYPE_CODES.includes(String(businessType.typeCode));

  private selectedCourtCentreId?: string;

  ngOnInit(): void {
    const courtCentre = this.initialValues().courtCentre;
    if (courtCentre) {
      this.handleCourtCentreChange(courtCentre);
    }
  }

  handleCourtCentreChange(courtCentre: OrganisationUnit, form?: NgForm): void {
    // a courtroom picked for another court would be refused by the service
    if (form && courtCentre?.id !== this.selectedCourtCentreId) {
      form.controls['courtRoomId']?.setValue(null);
    }
    this.selectedCourtCentreId = courtCentre?.id;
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

  handleResetFilters(form: NgForm): void {
    form.resetForm({ courtSession: 'ANY' });
    this.courtroomOptions = [];
    this.selectedCourtCentreId = undefined;
    this.errors.emit([]);
    this.resetFilters.emit();
  }
}
