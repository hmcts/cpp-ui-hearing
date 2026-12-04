import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { ValidationError } from '@cpp/pdk';
import { provideMockStore } from '@ngrx/store/testing';
import { of } from 'rxjs';
import { BulkResultEntryComponent } from '../bulk-result-entry.component';
import { BulkParsedResult, BulkResultEntry } from '../../../model';
import { getPromptChoiceForType } from '../../../../results/core/testing';
import { ReusableInfoService } from '../../../../results/core/services/reusable-info.service';
import { ResultPromptsFormComponent } from '../../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import { OneOfPromptChoiceComponent } from '../../../../results/enter-results/result-prompts-form/prompt-choices/oneof.component';
import {
  DraftResultPrompt,
  OneOfPromptChoice,
  PromptChoice
} from '../../../../results/results.interfaces';

describe('BulkResultEntryComponent', () => {
  let fixture: ComponentFixture<BulkResultEntryComponent>;
  let component: BulkResultEntryComponent;
  let reusableInfoService: { getValueForPromptChoice: jest.Mock };

  const promptChoice = { ...getPromptChoiceForType('TXT'), required: true };
  const parsedResult = {
    resultDefinitionId: 'd1',
    shortCode: 'NBWT',
    label: 'Warrant not backed for bail',
    category: 'F',
    promptChoices: [promptChoice],
    resolvedResultPrompts: []
  } as unknown as BulkParsedResult;
  const savedPrompt = {
    type: 'TXT',
    promptId: 'p1',
    promptRef: promptChoice.promptRef,
    label: 'Reason',
    value: 'Failed to pay'
  } as DraftResultPrompt;

  const entry = (overrides: Partial<BulkResultEntry> = {}): BulkResultEntry => ({
    id: 'r1',
    shortCode: 'NBWT',
    label: 'Warrant not backed for bail',
    status: 'unsaved',
    parsedResult,
    resultPrompts: [],
    errorMessage: null,
    ...overrides
  });

  const withPromptChoices = (promptChoices: PromptChoice[]): BulkResultEntry =>
    entry({ parsedResult: { ...parsedResult, promptChoices } });

  const render = (
    result: BulkResultEntry,
    { autoFocus = false, selectedHearingDate = null as string | null } = {}
  ) => {
    reusableInfoService = { getValueForPromptChoice: jest.fn(() => of(undefined)) };
    TestBed.configureTestingModule({
      imports: [BulkResultEntryComponent],
      providers: [
        provideMockStore({
          initialState: { hearings: { selectedHearingDate, current: { hearing: null } } }
        }),
        { provide: ReusableInfoService, useValue: reusableInfoService },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map() } } }
      ]
    });
    fixture = TestBed.createComponent(BulkResultEntryComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('result', result);
    fixture.componentRef.setInput('orderedDate', '2024-08-13');
    fixture.componentRef.setInput('autoFocus', autoFocus);
    fixture.detectChanges();
  };

  const byTestId = (id: string) => fixture.debugElement.query(By.css(`[data-test-id="${id}"]`));

  const outputs = () => {
    const saved: DraftResultPrompt[][] = [];
    const errors: (ValidationError[] | null)[] = [];
    component.savePrompts.subscribe(prompts => saved.push(prompts));
    component.errors.subscribe(e => errors.push(e));
    return { saved, errors };
  };

  const setFormValue = (promptRef: string, value: unknown) => {
    fixture.debugElement
      .query(By.directive(NgForm))
      .injector.get(NgForm)
      .controls[promptRef].setValue(value);
    fixture.detectChanges();
    tick();
  };

  const submitForm = () => {
    fixture.debugElement.query(By.css('button[type=submit]')).nativeElement.click();
    fixture.detectChanges();
    tick();
  };

  const errorMessages = (errors: (ValidationError[] | null)[]) =>
    (errors[errors.length - 1] ?? []).map(error => error.message);

  it('should show the prompts of an unsaved result in the result prompts form', () => {
    render(entry());

    const form = fixture.debugElement.query(By.directive(ResultPromptsFormComponent));
    expect(form).toBeTruthy();
    expect(byTestId('bulkResultLabel').nativeElement.textContent.trim()).toBe(
      'Warrant not backed for bail (NBWT)'
    );
  });

  it('should not save a result whose required details are missing (CRA-415 AC3)', fakeAsync(() => {
    render(entry());
    const { saved, errors } = outputs();
    tick();

    submitForm();

    expect(saved).toEqual([]);
    expect(errorMessages(errors)).toEqual([`${promptChoice.label} – Enter this information`]);
  }));

  it('should pass the values entered up when the details are saved (CRA-415 AC2)', fakeAsync(() => {
    render(entry());
    const { saved } = outputs();
    tick();

    setFormValue(promptChoice.promptRef, 'Failed to pay');
    submitForm();

    expect(saved).toEqual([
      [
        expect.objectContaining({
          type: 'TXT',
          promptRef: promptChoice.promptRef,
          value: 'Failed to pay'
        })
      ]
    ]);
  }));

  it('should check a date that must be in the future against the hearing date', fakeAsync(() => {
    const datePromptChoice = {
      ...getPromptChoiceForType('DATE'),
      required: true,
      futureDate: true
    };
    render(withPromptChoices([datePromptChoice]), { selectedHearingDate: '2024-08-13' });
    const { saved, errors } = outputs();
    tick();
    fixture.detectChanges();

    setFormValue(datePromptChoice.promptRef, '2024-08-13');
    submitForm();

    expect(saved).toEqual([]);
    expect(errorMessages(errors)).toEqual([
      `${datePromptChoice.label} – Enter a date in the future`
    ]);

    setFormValue(datePromptChoice.promptRef, '2024-08-14');
    submitForm();

    expect(saved).toEqual([
      [expect.objectContaining({ promptRef: datePromptChoice.promptRef, value: '2024-08-14' })]
    ]);
  }));

  it('should give ONEOF prompts the hearing date as the ordered date of their result line', fakeAsync(() => {
    const oneOf = { ...getPromptChoiceForType('ONEOF'), required: true } as OneOfPromptChoice;
    render(withPromptChoices([oneOf]));
    tick();

    const oneOfChoice = fixture.debugElement.query(By.directive(OneOfPromptChoiceComponent))
      .componentInstance as OneOfPromptChoiceComponent;
    oneOfChoice.selectedChildIndexChange$.next(1);
    tick();

    expect(reusableInfoService.getValueForPromptChoice).toHaveBeenCalledWith(
      oneOf.children[1],
      expect.objectContaining({ orderedDate: '2024-08-13' })
    );
  }));

  it('should show a saved result as a summary with a link to change it', () => {
    render(entry({ status: 'saved', resultPrompts: [savedPrompt] }));
    let edited = false;
    component.editPrompts.subscribe(() => (edited = true));

    expect(fixture.debugElement.query(By.directive(ResultPromptsFormComponent))).toBeNull();
    expect(byTestId('bulkResultSummary').nativeElement.textContent).toContain('Failed to pay');

    byTestId('changeBulkResultLink').nativeElement.click();
    expect(edited).toBe(true);
  });

  it('should say when a saved result has no details', () => {
    render(entry({ status: 'saved', parsedResult: { ...parsedResult, promptChoices: [] } }));

    expect(byTestId('bulkResultNoDetails')).toBeTruthy();
  });

  it('should show why a result cannot be used, as an alert', () => {
    render(entry({ status: 'failed', parsedResult: null, errorMessage: 'cannot use' }));

    const error = byTestId('bulkResultError').nativeElement as HTMLElement;
    expect(error.textContent.trim()).toBe('cannot use');
    expect(error.getAttribute('role')).toBe('alert');
  });

  it('should announce that the result details are loading', () => {
    render(entry({ status: 'loading', parsedResult: null }));

    expect(byTestId('bulkResultLoading').nativeElement.getAttribute('role')).toBe('status');
  });

  it('should move the focus to the heading of a result just chosen', () => {
    render(entry({ status: 'loading', parsedResult: null }), { autoFocus: true });

    expect(document.activeElement).toBe(byTestId('bulkResultLabel').nativeElement);
  });

  it('should leave the focus alone for a result already on screen', () => {
    render(entry());

    expect(document.activeElement).not.toBe(byTestId('bulkResultLabel').nativeElement);
  });

  it('should move the focus to the result heading once its details are saved', () => {
    render(entry());
    fixture.debugElement.query(By.css('button[type=submit]')).nativeElement.focus();

    fixture.componentRef.setInput(
      'result',
      entry({ status: 'saved', resultPrompts: [savedPrompt] })
    );
    fixture.detectChanges();

    expect(document.activeElement).toBe(byTestId('bulkResultLabel').nativeElement);
  });

  it('should move the focus into the form when the details are reopened', () => {
    render(entry({ status: 'saved', resultPrompts: [savedPrompt] }));
    const change = byTestId('changeBulkResultLink').nativeElement as HTMLElement;
    change.focus();
    change.click();

    fixture.componentRef.setInput('result', entry({ resultPrompts: [savedPrompt] }));
    fixture.detectChanges();

    const form = fixture.debugElement.query(By.directive(ResultPromptsFormComponent));
    expect(form.nativeElement.contains(document.activeElement)).toBe(true);
    expect(['INPUT', 'TEXTAREA', 'SELECT']).toContain(document.activeElement?.tagName);
  });

  it('should leave the focus alone when a result is updated without changing what is shown', () => {
    render(entry({ status: 'saved', resultPrompts: [savedPrompt] }));
    const change = byTestId('changeBulkResultLink').nativeElement as HTMLElement;
    change.focus();

    fixture.componentRef.setInput('result', entry({ status: 'saved', resultPrompts: [] }));
    fixture.detectChanges();

    expect(document.activeElement).toBe(byTestId('changeBulkResultLink').nativeElement);
  });

  it('should ask to delete the result with Delete result (CRA-397 AC3)', () => {
    render(entry());
    let deleted = false;
    component.deleteResult.subscribe(() => (deleted = true));

    byTestId('deleteBulkResultButton').nativeElement.click();

    expect(deleted).toBe(true);
  });
});
