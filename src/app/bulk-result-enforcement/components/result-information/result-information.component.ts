import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output, viewChildren } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  PdkButton,
  PdkCore,
  PdkFormFieldComponent,
  PdkGrid,
  PdkLinkDirective,
  PdkSelectComponent,
  SelectOption
} from '@cpp/pdk';
import { ResultPromptsFormComponent } from '../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import { DraftResultPrompt } from '../../../results/results.interfaces';
import { BulkResultEnforcementResolvedResult } from '../../model';
import { isResultReadyToContinue } from '../../utils/bulk-result-enforcement.helper';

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
    ResultPromptsFormComponent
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

  private readonly promptsForms = viewChildren(ResultPromptsFormComponent);
  private readonly capturedResultPrompts = new Map<string, DraftResultPrompt[]>();
  // Mandatory children only become relevant once the parent's own required
  // prompt choices (e.g. a ONEOF radio selection) have been answered, so their
  // visibility tracks the parent form's live validity rather than appearing
  // as soon as the parent result itself resolves.
  private readonly parentFormValid = new Map<string, boolean>();

  onSelectResult(id: string, shortCode: string): void {
    this.parentFormValid.delete(id);
    this.selectResult.emit({ id, shortCode });
  }

  onDeleteResult(id: string): void {
    this.deleteResult.emit(id);
  }

  onAddAnotherResult(): void {
    this.addAnotherResult.emit();
  }

  onFormSubmit(id: string, path: string[], resultPrompts: DraftResultPrompt[]): void {
    this.capturedResultPrompts.set(this.capturedResultPromptsKey(id, path), resultPrompts);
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

    this.promptsForms().forEach(promptsForm => promptsForm.submit());

    const allPromptsFormsValid = this.promptsForms().every(promptsForm => promptsForm.isValid());
    if (!allPromptsFormsValid) {
      return;
    }

    const resultsWithPromptsForm = this.results().filter(
      result => result.resolvedResult && result.resolvedResultLabel
    );

    this.continueClicked.emit(
      resultsWithPromptsForm.map(result => ({
        id: result.id,
        resultPrompts:
          this.capturedResultPrompts.get(this.capturedResultPromptsKey(result.id, [])) ?? [],
        children: result.children
          .filter(child => child.resolvedResult && child.resolvedResultLabel)
          .map(child => ({
            path: child.path,
            resultPrompts:
              this.capturedResultPrompts.get(
                this.capturedResultPromptsKey(result.id, child.path)
              ) ?? []
          }))
      }))
    );
  }

  private capturedResultPromptsKey(id: string, path: string[]): string {
    return `${id}|${path.join('>')}`;
  }
}
