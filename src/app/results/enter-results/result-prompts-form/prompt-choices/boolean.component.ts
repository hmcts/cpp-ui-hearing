import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { ControlContainer, NgForm, FormsModule } from '@angular/forms';
import { ForcedPromptValues, PromptChoice } from '../../../results.interfaces';
import { PdkFormFieldComponent, PdkRadioGroupComponent, PdkRadioButtonComponent } from '@cpp/pdk';
import { ResultPromptsFormLabelPipe } from '../result-prompts-form-label.pipe';
import { PromptChoiceValidatorDirective } from '../prompt-choice-validator.directive';

@Component({
  selector: 'cpp-boolean-prompt-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (forcedValue === undefined) {
    <pdk-form-field [label]="promptChoice | promptChoiceLabel" labelType="small">
      <pdk-radio-group
        inline
        [name]="promptChoice.promptRef"
        [ngModel]="value"
        [promptChoiceValidator]="promptChoice"
      >
        <pdk-radio-button [value]="true">Yes</pdk-radio-button>
        <pdk-radio-button [value]="false">No</pdk-radio-button>
      </pdk-radio-group>
    </pdk-form-field>
    } @else {
    <input type="hidden" [name]="promptChoice.promptRef" [ngModel]="forcedValue" />
    }
  `,
  viewProviders: [
    {
      provide: ControlContainer,
      useExisting: NgForm
    }
  ],
  imports: [
    FormsModule,
    PdkFormFieldComponent,
    PdkRadioGroupComponent,
    PdkRadioButtonComponent,
    ResultPromptsFormLabelPipe,
    PromptChoiceValidatorDirective
  ]
})
export class BooleanPromptChoiceComponent {
  @Input() promptChoice: PromptChoice;
  @Input() value?: boolean;
  /** Answer fixed for this hearing (ex-parte / bulk civil summons): the radios are hidden and this value is submitted. */
  @Input() forcedPromptValues?: ForcedPromptValues;

  get forcedValue(): boolean | undefined {
    return this.promptChoice ? this.forcedPromptValues?.[this.promptChoice.promptRef] : undefined;
  }
}
