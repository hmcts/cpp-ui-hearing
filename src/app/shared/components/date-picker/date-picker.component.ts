import {
  Component,
  forwardRef,
  Injector,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  Type,
  ViewChild,
  ViewEncapsulation,
  input,
  output
} from '@angular/core';
import moment from 'moment';
import {
  AbstractControl,
  ControlValueAccessor,
  FormsModule,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  NgControl,
  ValidationErrors,
  Validator
} from '@angular/forms';
import {
  FormFieldControl,
  PdkDateInputComponent,
  PdkInsetTextComponent,
  PdkMarginDirective
} from '@cpp/pdk';

@Component({
  selector: 'date-picker',
  template: `
    <div class="flex-column">
      <pdk-date-input
        #datePicker
        name="datePicker"
        (blur)="blur.emit($event)"
        required
        [id]="id"
        [ariaDescribedBy]="ariaDescribedBy"
        [minDate]="minDate()"
        [maxDate]="maxDate()"
        (ngModelChange)="onValueChange($event)"
        [ngModel]="dateValue"
        picker
      ></pdk-date-input>
      @if (isValidDate()) {
      <pdk-inset-text pdk-margin-top="5" pdk-margin-bottom="1" role="status">
        Selected day: {{ getWeekDay() }}
      </pdk-inset-text>
      }
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatePickerComponent),
      multi: true
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => DatePickerComponent),
      multi: true
    },
    {
      provide: FormFieldControl,
      useExisting: forwardRef(() => DatePickerComponent),
      multi: true
    }
  ],
  encapsulation: ViewEncapsulation.None,
  imports: [PdkDateInputComponent, FormsModule, PdkInsetTextComponent, PdkMarginDirective]
})
export class DatePickerComponent
  implements ControlValueAccessor, FormFieldControl, Validator, OnInit, OnChanges
{
  @Input() id: string;
  @Input('aria-describedby') ariaDescribedBy: string;
  readonly minDate = input<string>(undefined);
  readonly maxDate = input<string>(undefined);
  readonly preselectedValue = input<string>(undefined);
  readonly handleDateUpdate = output<string>();
  readonly blur = output();
  @ViewChild('datePicker', { static: true }) dateInput: PdkDateInputComponent;

  dateValue: string;
  controlType = 'date';
  get multi() {
    return this.dateInput.multi;
  }

  private propagateChange(_: any) {}

  get ngControl(): NgControl {
    return this.injector.get(NgControl as Type<NgControl>);
  }

  constructor(private injector: Injector) {}

  ngOnInit() {
    const preselectedValue = this.preselectedValue();
    if (preselectedValue) {
      this.onValueChange(preselectedValue);
    }
  }

  ngOnChanges(changeObj: SimpleChanges) {
    if (changeObj.preselectedValue && changeObj.preselectedValue.currentValue) {
      this.onValueChange(changeObj.preselectedValue.currentValue);
    }
  }

  onValueChange(event: string) {
    if (!event || (event && this.dateValue === event)) {
      return;
    }
    if (moment(event, moment.ISO_8601).isValid() && event.length === 10) {
      this.dateValue = moment(event).format('YYYY-MM-DD');
      this.propagateChange(this.dateValue);
      this.handleDateUpdate.emit(this.dateValue);
    } else {
      this.dateValue = event;
      this.propagateChange(null);
    }
  }

  registerOnChange(fn: (_: any) => {}) {
    this.propagateChange = fn.bind(this);
  }

  registerOnTouched(_fn: (_: unknown) => void): void {}

  writeValue(value: string): void {
    if (moment(value, moment.ISO_8601).isValid() && value.length === 10) {
      this.dateValue = moment(value).format('YYYY-MM-DD');
      this.propagateChange(this.dateValue);
      this.handleDateUpdate.emit(this.dateValue);
    } else {
      this.dateValue = null;
    }
  }

  validate(c: AbstractControl): ValidationErrors | null {
    if (c.value && moment(c.value, moment.ISO_8601).isValid()) {
      c.setErrors(null, { emitEvent: true });
      return null;
    }

    return { invalidEntry: { actual: c.value } };
  }

  getWeekDay(): string {
    return moment(this.dateValue, moment.ISO_8601).isValid()
      ? moment(this.dateValue).format('dddd')
      : null;
  }

  isValidDate(): boolean {
    return (
      this.dateValue &&
      this.dateValue.length === 10 &&
      moment(this.dateValue, moment.ISO_8601).isValid()
    );
  }
}
