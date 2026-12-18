import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output, signal, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PdkButton,
  PdkCore,
  PdkFormFieldComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkSelectComponent,
  SelectOption,
  ValidationError
} from '@cpp/pdk';
import { ResultPromptsSummaryComponent } from '../../../results/common/components/result-prompts-summary.component';
import { ResultPromptsFormComponent } from '../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import { DraftResultPrompt } from '../../../results/results.interfaces';
import { BulkResultEnforcementResolvedResult } from '../../model';
import {
  isResultReadyToContinue,
  requiresAllocatedHearing
} from '../../utils/bulk-result-enforcement.helper';

export interface SelectResultEvent {
  id: string;
  shortCode: string;
}

export interface CapturedChildResultPrompts {
  path: string[];
  resultPrompts: DraftResultPrompt[];
}

export interface CapturedResultPrompts {
  id: string;
  resultPrompts: DraftResultPrompt[];
  children: CapturedChildResultPrompts[];
}

export interface FindAvailableHearingEvent {
  id: string;
  path: string[];
  capturedResults: CapturedResultPrompts[];
}

@Component({
  selector: 'result-information',
  templateUrl: './result-information.component.html',
  imports: [
    FormsModule,
    NgTemplateOutlet,
    PdkCore,
    PdkButton,
    PdkFormFieldComponent,
    PdkGrid,
    PdkLinkDirective,
    PdkSelectComponent,
    ResultPromptsFormComponent,
    ResultPromptsSummaryComponent
  ]
})
export class ResultInformationComponent {
  resultOptions = input<SelectOption<string>[]>([]);
  results = input<BulkResultEnforcementResolvedResult[]>([]);
  canContinue = input<boolean>(false);

  selectResult = output<SelectResultEvent>();
  deleteResult = output<string>();
  addAnotherResult = output<void>();
  continueClicked = output<CapturedResultPrompts[]>();
  findAvailableHearing = output<FindAvailableHearingEvent>();
  errors = output<ValidationError[] | null>();

  private readonly promptsForms = viewChildren(ResultPromptsFormComponent);
  private readonly capturedResultPrompts = new Map<string, DraftResultPrompt[]>();
  private readonly formErrorsByKey = new Map<string, ValidationError[] | null>();
  // Reserved formErrorsByKey entry for Find Hearing only: the "Select a next hearing" errors
  // built by buildMissingHearingErrors for NHMC results that still need a hearing allocated via
  // "Find an available hearing". These aren't reported by any result's own prompts form (NHMC
  // renders a read-only summary, not a form - see nhmcLink), so they can't use a
  // capturedResultPromptsKey(id, path) key and get this one fixed key instead.
  private readonly missingHearingErrorsKey = '__missing_hearing_errors__';
  // Mandatory children only become relevant once the parent's own required
  // prompt choices (e.g. a ONEOF radio selection) have been answered, so their
  // visibility tracks the parent form's live validity rather than appearing
  // as soon as the parent result itself resolves.
  private readonly parentFormValid = new Map<string, boolean>();
  // An NHMC child has no prompts form of its own to drive a "submitted"
  // state, so its inline "Select a next hearing" error (like every other
  // field's error) only appears once the user has actually tried to
  // continue, not as soon as the section itself becomes visible.
  readonly hasAttemptedContinue = signal(false);

  onSelectResult(id: string, shortCode: string): void {
    this.parentFormValid.delete(id);
    this.clearFormErrorsFor(id);
    this.selectResult.emit({ id, shortCode });
  }

  onDeleteResult(id: string): void {
    this.clearFormErrorsFor(id);
    this.deleteResult.emit(id);
  }

  onAddAnotherResult(): void {
    this.addAnotherResult.emit();
  }

  onFindAvailableHearing(id: string, path: string[]): void {
    // Navigating to "Find an available hearing" leaves this page (and this
    // component is destroyed) just like Continue does, so any prompt already
    // answered elsewhere on the page (e.g. a sibling child's radio choice)
    // needs capturing here too, or it's silently lost on the way back.
    this.promptsForms().forEach(promptsForm => promptsForm.submit());
    this.findAvailableHearing.emit({ id, path, capturedResults: this.captureResultPrompts() });
  }

  onFormSubmit(id: string, path: string[], resultPrompts: DraftResultPrompt[]): void {
    this.capturedResultPrompts.set(this.capturedResultPromptsKey(id, path), resultPrompts);
  }

  onFormErrors(id: string, path: string[], errors: ValidationError[] | null): void {
    this.formErrorsByKey.set(this.capturedResultPromptsKey(id, path), errors);
    this.emitAggregatedErrors();
  }

  nhmcErrorId(id: string, path: string[]): string {
    return `missing-hearing-${id}-${path.join('-')}`;
  }

  onParentFormValidityChange(id: string, valid: boolean): void {
    this.parentFormValid.set(id, valid);
  }

  showChildrenFor(id: string): boolean {
    const liveValidity = this.parentFormValid.get(id);
    if (liveValidity !== undefined) {
      return liveValidity;
    }

    // Before any live change fires for this row (e.g. just after navigating
    // back with a result already answered), fall back to whether it was
    // already validly answered previously.
    const result = this.results().find(entry => entry.id === id);
    return result !== undefined && result.enteredResultPrompts.length > 0;
  }

  onContinue(): void {
    if (!this.results().every(isResultReadyToContinue)) {
      return;
    }

    this.hasAttemptedContinue.set(true);
    this.promptsForms().forEach(promptsForm => promptsForm.submit());

    const allPromptsFormsValid = this.promptsForms().every(promptsForm => promptsForm.isValid());
    const missingHearingErrors = this.buildMissingHearingErrors();
    this.formErrorsByKey.set(
      this.missingHearingErrorsKey,
      missingHearingErrors.length > 0 ? missingHearingErrors : null
    );
    this.emitAggregatedErrors();

    if (!allPromptsFormsValid || missingHearingErrors.length > 0) {
      return;
    }

    this.continueClicked.emit(this.captureResultPrompts());
  }

  private captureResultPrompts(): CapturedResultPrompts[] {
    const resultsWithPromptsForm = this.results().filter(
      result => result.resolvedResult && result.resolvedResultLabel
    );

    return resultsWithPromptsForm.map(result => ({
      id: result.id,
      // A top-level NHMC result is rendered as a read-only summary rather
      // than a form (see nhmcLink in the template), so nothing is ever
      // captured via onFormSubmit for its path. Falling back to [] in that
      // case would wipe out prompts already set elsewhere (e.g. by
      // allocating a hearing), so fall back to what was already entered
      // instead - same reasoning as the per-child fallback just below.
      resultPrompts:
        this.capturedResultPrompts.get(this.capturedResultPromptsKey(result.id, [])) ??
        result.enteredResultPrompts,
      children: result.children
        .filter(child => child.resolvedResult && child.resolvedResultLabel)
        .map(child => ({
          path: child.path,
          // Children like NHMC are rendered as a read-only summary rather than
          // a form (see nhmcLink in the template), so nothing is ever captured
          // via onFormSubmit for their path. Falling back to [] in that case
          // would wipe out prompts already set elsewhere (e.g. by allocating a
          // hearing), so fall back to what was already entered instead.
          resultPrompts:
            this.capturedResultPrompts.get(this.capturedResultPromptsKey(result.id, child.path)) ??
            child.enteredResultPrompts
        }))
    }));
  }

  private capturedResultPromptsKey(id: string, path: string[]): string {
    return `${id}|${path.join('>')}`;
  }

  // Prefix match, not an exact delete, because the caller (onSelectResult/onDeleteResult) only
  // has the result's id - not the paths of whatever children it currently has - so it has no way
  // to name their exact "<id>|<path>" keys. Every child's key still starts with the same "<id>|"
  // prefix, so matching on that finds and clears the result's own entry plus all of its
  // children's, without needing to know those paths up front.
  private clearFormErrorsFor(id: string): void {
    const prefix = this.capturedResultPromptsKey(id, []);
    Array.from(this.formErrorsByKey.keys())
      .filter(key => key.startsWith(prefix))
      .forEach(key => this.formErrorsByKey.delete(key));
    this.emitAggregatedErrors();
  }

  private emitAggregatedErrors(): void {
    const combined = Array.from(this.formErrorsByKey.values()).reduce<ValidationError[]>(
      (allErrors, formErrors) => allErrors.concat(formErrors ?? []),
      []
    );
    this.errors.emit(combined.length > 0 ? combined : null);
  }

  private buildMissingHearingErrors(): ValidationError[] {
    const errors: ValidationError[] = [];

    this.results().forEach(result => {
      if (requiresAllocatedHearing(result.shortCode) && result.enteredResultPrompts.length === 0) {
        errors.push({
          id: this.nhmcErrorId(result.id, []),
          message: `Select a next hearing for ${result.resolvedResultLabel}`
        });
      }

      // A mandatory child (e.g. NHMC) only becomes relevant once it's
      // actually visible to the user (see showChildrenFor) - flagging it
      // before then would reference a field the user can't see or act on yet.
      if (!this.showChildrenFor(result.id)) {
        return;
      }

      result.children.forEach(child => {
        if (requiresAllocatedHearing(child.shortCode) && child.enteredResultPrompts.length === 0) {
          errors.push({
            id: this.nhmcErrorId(result.id, child.path),
            message: `Select a next hearing for ${result.resolvedResultLabel}`
          });
        }
      });
    });

    return errors;
  }
}
