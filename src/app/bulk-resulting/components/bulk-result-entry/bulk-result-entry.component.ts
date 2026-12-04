import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  Input,
  Output,
  ViewChild
} from '@angular/core';
import { PdkButton, PdkCore, ValidationError } from '@cpp/pdk';
import { ResultPromptsSummaryComponent } from '../../../results/common/components/result-prompts-summary.component';
import { DraftResultLineComponent } from '../../../results/enter-results/draft-result-line/draft-result-line.component';
import { ResultPromptsFormComponent } from '../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import { DraftResultPrompt } from '../../../results/results.interfaces';
import { BulkResultEntry } from '../../model';

/**
 * One result on the results screen: its prompts in the same form as for a single case,
 * then a summary once they are saved.
 */
@Component({
  selector: 'bulk-result-entry',
  templateUrl: './bulk-result-entry.component.html',
  imports: [PdkButton, PdkCore, ResultPromptsFormComponent, ResultPromptsSummaryComponent],
  providers: [
    // the ONEOF prompt reads the ordered date from the result line it sits in
    { provide: DraftResultLineComponent, useExisting: forwardRef(() => BulkResultEntryComponent) }
  ]
})
export class BulkResultEntryComponent implements AfterViewInit {
  @Input({ required: true }) result!: BulkResultEntry;
  @Input() orderedDate: string | null = null;
  // a result just chosen takes the focus, as the Select result field that had it is removed
  @Input() autoFocus = false;

  @Output() savePrompts = new EventEmitter<DraftResultPrompt[]>();
  @Output() editPrompts = new EventEmitter<void>();
  @Output() deleteResult = new EventEmitter<void>();
  @Output() errors = new EventEmitter<ValidationError[] | null>();

  @ViewChild('heading') heading?: ElementRef<HTMLElement>;

  ngAfterViewInit(): void {
    if (this.autoFocus) {
      this.heading?.nativeElement.focus();
    }
  }

  get resultLine(): { orderedDate: string | null } {
    return { orderedDate: this.orderedDate };
  }

  get hasPrompts(): boolean {
    return (this.result.parsedResult?.promptChoices ?? []).length > 0;
  }
}
