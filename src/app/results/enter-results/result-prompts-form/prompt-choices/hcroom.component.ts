import { ChangeDetectionStrategy, Component, Input, ViewChild } from '@angular/core';
import { ControlContainer, NgForm, NgModel, FormsModule } from '@angular/forms';
import { SelectOption, PdkFormFieldComponent, PdkSelectComponent } from '@cpp/pdk';
import { getOrganisationUnits } from '@cpp/reference-data';
import { select, Store } from '@ngrx/store';
import { combineLatest, Observable } from 'rxjs';
import { map, pairwise, startWith } from 'rxjs/operators';
import { ResultsState } from '../../../core/store';
import { PromptChoice } from '../../../results.interfaces';
import { AsyncPipe } from '@angular/common';
import { ResultPromptsFormLabelPipe } from '../result-prompts-form-label.pipe';
import { PromptChoiceValidatorDirective } from '../prompt-choice-validator.directive';

const hCHOUSEOrganisationName = 'hCHOUSEOrganisationName';

@Component({
  selector: 'cpp-hcroom-prompt-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pdk-form-field [label]="promptChoice | promptChoiceLabel" labelType="small">
      <pdk-select
        [ngModel]="value"
        [name]="promptChoice.promptRef"
        [options]="options$ | async"
        justified
        placeholder="Select a courtroom"
        [promptChoiceValidator]="promptChoice"
      >
      </pdk-select>
    </pdk-form-field>
  `,
  viewProviders: [
    {
      provide: ControlContainer,
      useExisting: NgForm
    }
  ],
  imports: [
    FormsModule,
    AsyncPipe,
    PdkFormFieldComponent,
    PdkSelectComponent,
    ResultPromptsFormLabelPipe,
    PromptChoiceValidatorDirective
  ]
})
export class CourtroomPromptChoiceComponent {
  @Input() promptChoice: PromptChoice;
  @Input() value?: string;
  @ViewChild(NgModel) ngModel: NgModel;

  options$: Observable<SelectOption<string>[]>;

  constructor(controlContainer: ControlContainer, store: Store<ResultsState>) {
    const courthouse$ = controlContainer.valueChanges.pipe(
      select(values => values[hCHOUSEOrganisationName] as string | null),
      startWith(null),
      pairwise(),
      map(([previous, current]) => {
        // Preserve the saved courtroom while the form is being populated.
        if (previous && previous !== current) {
          this.ngModel.control.reset();
        }
        return current;
      })
    );

    this.options$ = combineLatest([courthouse$, store.select(getOrganisationUnits)]).pipe(
      map(([courtCentreName, organisationUnits]) => {
        const court = organisationUnits?.find(unit => unit.oucodeL3Name === courtCentreName);
        return (court?.courtrooms ?? []).map(courtroom => ({
          label: courtroom.courtroomName,
          value: courtroom.courtroomName
        }));
      })
    );
  }
}
