import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { keyBy } from 'lodash-es';
import {
  createDraftResultPromptsFromValueMap,
  isOptionalPromptChoice,
  isRequiredPromptChoice
} from '../../core/helpers';
import { DraftResultPrompt, PromptChoice, PromptEntry } from '../../results.interfaces';
import { FormsModule, NgForm } from '@angular/forms';
import { ResultPromptsFormControlComponent } from './result-prompts-form-control.component';

@Component({
  selector: 'cpp-result-prompts-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      #form="ngForm"
      pdk-form
      errorFormat="extended"
      novalidate
      (errors)="errors.emit($event)"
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

      @if (optionalPromptChoices.length > 0 && includeSaveDraftResult) {
      <details pdk-details [open]="openOptionalResultPrompts">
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
  // When false, hides the "Optional result details" disclosure (optional prompt
  // fields are not rendered at all) and the "Save result details" button, for
  // consumers that collect values for several of these forms under their own
  // single overall submit action instead.
  @Input() includeSaveDraftResult = true;

  @Output() formSubmit = new EventEmitter<DraftResultPrompt[]>();
  @Output() errors = new EventEmitter<ValidationError[] | null>();
  // Emits live (on every field change, independent of submission) whether all
  // required prompt choices currently hold a valid value. Lets a consumer
  // react as soon as the user answers a required field, without waiting for
  // an explicit submit.
  @Output() formValidityChange = new EventEmitter<boolean>();

  @ViewChild(NgForm) private form!: NgForm;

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
      .subscribe(() => this.formValidityChange.emit(this.form.valid));
  }

  handleValidSubmit(values: Record<string, unknown>) {
    this.formSubmit.emit(createDraftResultPromptsFromValueMap(this.allPromptChoices, values));
  }

  // Lets a parent trigger this form's submit pipeline without the (hidden when
  // includeSaveDraftResult is false) Save button — re-emitting on the form's
  // own ngSubmit runs the same pdk-form validity gating a real click would.
  // this is called in result-information.component.ts of bulk-result-enforcement feature.
  submit(): void {
    this.form.ngSubmit.emit(this.form.value);
  }

  // Lets a parent check whether this form's required fields currently hold
  // valid values, e.g. to decide whether it's safe to proceed past a
  // combined "Continue" action covering several of these forms.
  isValid(): boolean {
    return this.form.valid;
  }
}
