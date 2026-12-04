import {
  AfterViewChecked,
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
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
export class BulkResultEntryComponent implements OnChanges, AfterViewInit, AfterViewChecked {
  @Input({ required: true }) result!: BulkResultEntry;
  @Input() orderedDate: string | null = null;
  // a result just chosen takes the focus, as the Select result field that had it is removed
  @Input() autoFocus = false;
  // the result was sent and is unanswered, so it cannot be changed or deleted
  @Input() locked = false;

  @Output() savePrompts = new EventEmitter<DraftResultPrompt[]>();
  @Output() editPrompts = new EventEmitter<void>();
  @Output() deleteResult = new EventEmitter<void>();
  @Output() errors = new EventEmitter<ValidationError[] | null>();

  @ViewChild('heading') heading?: ElementRef<HTMLElement>;

  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  // saving the details replaces the form with a summary, and Change the summary with the form,
  // so the focus moves from the control that is gone to what took its place
  private pendingFocus: 'heading' | 'form' | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['result'];
    if (!change || change.firstChange) {
      return;
    }
    const before = (change.previousValue as BulkResultEntry | undefined)?.status;
    const now = (change.currentValue as BulkResultEntry).status;
    if (before === 'unsaved' && now === 'saved') {
      this.pendingFocus = 'heading';
    } else if (before === 'saved' && now === 'unsaved') {
      this.pendingFocus = 'form';
    }
  }

  ngAfterViewInit(): void {
    if (this.autoFocus) {
      this.focusHeading();
    }
  }

  ngAfterViewChecked(): void {
    const pendingFocus = this.pendingFocus;
    if (!pendingFocus) {
      return;
    }
    this.pendingFocus = null;
    const field =
      pendingFocus === 'form'
        ? this.host.nativeElement.querySelector<HTMLElement>(
            'cpp-result-prompts-form input, cpp-result-prompts-form select, cpp-result-prompts-form textarea'
          )
        : null;
    if (field) {
      field.focus();
    } else {
      this.focusHeading();
    }
  }

  onDeleteResult(): void {
    if (!this.locked) {
      this.deleteResult.emit();
    }
  }

  focusHeading(): void {
    this.heading?.nativeElement.focus();
  }

  get resultLine(): { orderedDate: string | null } {
    return { orderedDate: this.orderedDate };
  }

  get hasPrompts(): boolean {
    return (this.result.parsedResult?.promptChoices ?? []).length > 0;
  }
}
