import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  ViewChild,
  ViewEncapsulation
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  PdkButtonDirective,
  PdkButtonGroupComponent,
  PdkDetailsSummary,
  PdkFormComponent,
  PdkPaddingDirective,
  ValidationError
} from '@cpp/pdk';
import { flatMap, keyBy } from 'lodash-es';
import {
  createDraftResultPromptsFromValueMap,
  isAddressPromptChoice,
  isNameAddressPromptChoice,
  isOneOfPromptChoice,
  isOptionalPromptChoice,
  isRequiredPromptChoice
} from '../../core/helpers';
import {
  DraftResultPrompt,
  PromptChoice,
  PromptChoiceChild,
  PromptEntry
} from '../../results.interfaces';
import { FormsModule, NgForm } from '@angular/forms';
import { ResultPromptsFormControlComponent } from './result-prompts-form-control.component';

// The names a prompt choice's inputs are registered under in the form. Most use
// the promptRef, but address-like and ONEOF prompt choices render several inputs.
const getControlNames = (promptChoice: PromptChoice | PromptChoiceChild): string[] => {
  const { promptRef } = promptChoice;

  if (isAddressPromptChoice(promptChoice)) {
    return promptChoice.children.map(child => child.promptRef);
  }
  if (isNameAddressPromptChoice(promptChoice)) {
    return [`${promptRef}AddressType`, ...promptChoice.children.map(child => child.promptRef)];
  }
  if (isOneOfPromptChoice(promptChoice)) {
    return [`${promptRef}ChildIndex`, ...flatMap(promptChoice.children, getControlNames)];
  }
  return [promptRef];
};

@Component({
  selector: 'cpp-result-prompts-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      #form="ngForm"
      pdk-form
      errorFormat="extended"
      novalidate
      (errors)="handleErrors($event)"
      (validSubmit)="handleValidSubmit(form.value)"
    >
      <!-- Required prompt choices -->

      @for (promptChoice of requiredPromptChoices; track promptChoice.promptRef) {
      <cpp-prompt-choice
        [shortCode]="shortCode"
        [promptChoice]="promptChoice"
        [hasHmctsOrganisation]="hasHmctsOrganisation"
        [prosecutorToBeNotified]="prosecutorToBeNotified"
        [isExParteCase]="isExParteCase"
        [resultPrompt]="resultPromptsKeyedByPromptRef[promptChoice.promptRef]"
      >
      </cpp-prompt-choice>
      }
      <!-- Optional prompt choices -->

      @if (optionalPromptChoices.length > 0) {
      <details #optionalDetails pdk-details [open]="openOptionalResultPrompts">
        <summary>Optional result details</summary>
        <pdk-details-text pdk-padding-bottom="0">
          @for (promptChoice of optionalPromptChoices; track promptChoice.promptRef) {
          <cpp-prompt-choice
            [shortCode]="shortCode"
            [promptChoice]="promptChoice"
            [hasHmctsOrganisation]="hasHmctsOrganisation"
            [prosecutorToBeNotified]="prosecutorToBeNotified"
            [isExParteCase]="isExParteCase"
            [resultPrompt]="resultPromptsKeyedByPromptRef[promptChoice.promptRef]"
          >
          </cpp-prompt-choice>
          }
        </pdk-details-text>
      </details>
      } @if (includeSaveDraftResult) {
      <pdk-button-group>
        <button pdk-button type="submit">Save result details</button>
      </pdk-button-group>
      }
    </form>
  `,
  encapsulation: ViewEncapsulation.None,
  styles: [
    `
      cpp-result-prompts-form pdk-details-text cpp-prompt-choice:last-of-type *:last-child,
      cpp-result-prompts-form form > *:last-child *:last-child {
        margin-bottom: 0 !important;
      }
    `
  ],
  imports: [
    FormsModule,
    ResultPromptsFormControlComponent,
    PdkButtonGroupComponent,
    PdkButtonDirective,
    PdkFormComponent,
    PdkPaddingDirective,
    PdkDetailsSummary
  ]
})
export class ResultPromptsFormComponent implements OnInit, AfterViewInit {
  // Prompt choices act as the schema for the form, and instruct the component
  // how to build the inputs for collecting the values required. Due to
  // associations between parent/child prompt choices (such as 'oneOf' component
  // types), prompt choices may be nested within one another.
  @Input()
  set promptChoices(promptChoices: PromptChoice[]) {
    const durationRefs = new Set(
      promptChoices.filter(pc => pc.type === 'DURATION').map(pc => pc.promptRef)
    );
    // INTM prompts that share a promptRef with a DURATION are sub-components of
    // the DURATION input — exclude them to prevent a duplicate standalone control
    // and to avoid submitting a result prompt with a mismatched value type.
    const renderablePromptChoices = promptChoices.filter(
      pc => !(pc.type === 'INTM' && durationRefs.has(pc.promptRef))
    );
    this.allPromptChoices = renderablePromptChoices;
    this.optionalPromptChoices = renderablePromptChoices.filter(isOptionalPromptChoice);
    this.requiredPromptChoices = renderablePromptChoices.filter(isRequiredPromptChoice);
  }
  // Result prompts represent a completed prompt choice (i.e. a value has been
  // collected). Besides the value, they contain a small subset of the original
  // prompt choice metadata for display purposes.
  @Input()
  set resultPrompts(resultPrompts: DraftResultPrompt[]) {
    this.resultPromptsKeyedByPromptRef = keyBy(resultPrompts, 'promptRef');
  }
  @Input() shortCode?: string;
  @Input() hasHmctsOrganisation?: boolean;
  @Input() prosecutorToBeNotified?: PromptEntry[];
  @Input() isExParteCase?: boolean;
  // Bulk entry submits all forms via Continue, so it only hides the per-form Save button.
  @Input() includeSaveDraftResult = true;

  @Output() formSubmit = new EventEmitter<DraftResultPrompt[]>();
  // The answers as they stand when submit() finds the form invalid. They haven't
  // passed validation, so are only good for repopulating the form later.
  @Output() invalidSubmit = new EventEmitter<DraftResultPrompt[]>();
  @Output() errors = new EventEmitter<ValidationError[] | null>();
  // Emits live (on every field change, independent of submission) whether the
  // required prompt choices hold valid values. Optional ones are left out, so an
  // optional mistake doesn't hide anything a consumer shows on the strength of this.
  @Output() formValidityChange = new EventEmitter<boolean>();

  @ViewChild(NgForm) private form!: NgForm;
  @ViewChild('optionalDetails', { read: ElementRef })
  private optionalDetails?: ElementRef<HTMLDetailsElement>;

  private readonly destroyRef = inject(DestroyRef);

  openOptionalResultPrompts = false;
  optionalPromptChoices: PromptChoice[] = [];
  requiredPromptChoices: PromptChoice[] = [];
  resultPromptsKeyedByPromptRef: Record<string, DraftResultPrompt> = {};

  private allPromptChoices: PromptChoice[] = [];

  ngOnInit() {
    // If any of the optional prompt choices already have values (i.e. a
    // corresponding result prompt), then expand the optional prompt choices in
    // the UI. This is to cater for situations where an optional prompt choice
    // has a value, but if the choice were collapsed, this would not be apparent
    // to the user.
    this.openOptionalResultPrompts = this.optionalPromptChoices.some(promptChoice =>
      Boolean(this.resultPromptsKeyedByPromptRef[promptChoice.promptRef])
    );
  }

  ngAfterViewInit(): void {
    this.form.valueChanges
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() =>
        this.formValidityChange.emit(!this.hasInvalidControl(this.requiredPromptChoices))
      );
  }

  handleErrors(errors: ValidationError[] | null): void {
    // Uses the controls, not the errors' controlRef, which isn't always a DOM node.
    if (this.optionalDetails && this.hasInvalidControl(this.optionalPromptChoices)) {
      this.optionalDetails.nativeElement.open = true;
    }
    this.errors.emit(errors);
  }

  handleValidSubmit(values: Record<string, unknown>) {
    this.formSubmit.emit(this.createResultPrompts(values));
  }

  // Lets a parent trigger this form's submit pipeline without the (hidden when
  // includeSaveDraftResult is false) Save button — re-emitting on the form's
  // own ngSubmit runs the same pdk-form validity gating a real click would.
  // this is called in result-information.component.ts of bulk-result-enforcement feature.
  submit(): void {
    this.form.ngSubmit.emit(this.form.value);
    if (!this.isValid()) {
      this.invalidSubmit.emit(this.createResultPrompts(this.form.value));
    }
  }

  // Bulk Continue checks every form, including populated optional prompts.
  isValid(): boolean {
    return this.form.valid;
  }

  private createResultPrompts(values: Record<string, unknown>): DraftResultPrompt[] {
    return createDraftResultPromptsFromValueMap(this.allPromptChoices, values);
  }

  private hasInvalidControl(promptChoices: PromptChoice[]): boolean {
    return flatMap(promptChoices, getControlNames).some(name => this.form.controls[name]?.invalid);
  }
}
