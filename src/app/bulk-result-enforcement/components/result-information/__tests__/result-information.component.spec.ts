import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SelectOption } from '@cpp/pdk';
import { ResultPromptsFormComponent } from '../../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import {
  BooleanPromptChoice,
  DraftResultPrompt,
  PromptChoice,
  ResolvedParsedResult,
  TextPromptChoice,
  UnresolvedParsedResult
} from '../../../../results/results.interfaces';
import {
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementResolvedResult
} from '../../../model';
import { CapturedResultPrompts, ResultInformationComponent } from '../result-information.component';

const resultOptions: SelectOption<string>[] = [
  { value: 'TEXT', label: 'Text' },
  { value: 'WDN', label: 'Enforcement warrant withdrawn' }
];

function buildPromptChoice(promptRef: string, label: string): BooleanPromptChoice {
  return {
    type: 'BOOLEAN',
    code: promptRef,
    label,
    promptRef,
    promptOrder: 1,
    required: true
  };
}

function buildTextPromptChoice(promptRef: string, label: string): TextPromptChoice {
  return {
    type: 'TXT',
    code: promptRef,
    label,
    promptRef,
    promptOrder: 1,
    required: true
  };
}

function buildDraftResultPrompt(promptRef: string, label: string): DraftResultPrompt {
  return {
    type: 'BOOLEAN',
    promptId: `id-${promptRef}`,
    promptRef,
    label,
    value: true
  };
}

function buildResolvedResult(
  shortCode: string,
  label: string,
  promptChoices: PromptChoice[] = [],
  resolvedResultPrompts: DraftResultPrompt[] = []
): ResolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText: shortCode,
    resultDefinitionId: `id-${shortCode}`,
    label,
    shortCode,
    resultLevel: 'C',
    excludedFromResults: false,
    promptChoices,
    conditionalMandatory: false,
    unresolvedParts: [],
    resolvedResultPrompts
  };
}

function buildUnresolvedResult(originalText: string): UnresolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText,
    unresolvedParts: []
  };
}

function buildEmptyResultEntry(id: string): BulkResultEnforcementResolvedResult {
  return {
    id,
    shortCode: null,
    resolvedResult: null,
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: null,
    childrenResolved: false,
    children: []
  };
}

function buildPendingResultEntry(
  id: string,
  shortCode: string
): BulkResultEnforcementResolvedResult {
  return {
    id,
    shortCode,
    resolvedResult: null,
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: null,
    childrenResolved: false,
    children: []
  };
}

function buildResolvedResultEntry(
  id: string,
  shortCode: string,
  label: string,
  promptChoices: PromptChoice[] = [],
  resultPrompts: DraftResultPrompt[] = [],
  children: BulkResultEnforcementChildResultPrompts[] = [],
  enteredResultPrompts: DraftResultPrompt[] = []
): BulkResultEnforcementResolvedResult {
  return {
    id,
    shortCode,
    resolvedResult: buildResolvedResult(shortCode, label, promptChoices, resultPrompts),
    resolvedResultLabel: label,
    promptChoices,
    resultPrompts,
    enteredResultPrompts,
    resolveResultError: null,
    childrenResolved: true,
    children
  };
}

function buildUnresolvedResultEntry(
  id: string,
  shortCode: string
): BulkResultEnforcementResolvedResult {
  return {
    id,
    shortCode,
    resolvedResult: buildUnresolvedResult(shortCode),
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: null,
    childrenResolved: true,
    children: []
  };
}

function buildErroredResultEntry(
  id: string,
  shortCode: string,
  error: string
): BulkResultEnforcementResolvedResult {
  return {
    id,
    shortCode,
    resolvedResult: null,
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: error,
    childrenResolved: true,
    children: []
  };
}

function buildChildResultPrompts(
  shortCode: string,
  label: string,
  path: string[],
  promptChoices: BooleanPromptChoice[] = [],
  resultPrompts: DraftResultPrompt[] = []
): BulkResultEnforcementChildResultPrompts {
  return {
    shortCode,
    label,
    path,
    resolvedResult: buildResolvedResult(shortCode, label, promptChoices, resultPrompts),
    resolvedResultLabel: label,
    promptChoices,
    resultPrompts,
    enteredResultPrompts: [],
    resolveResultError: null
  };
}

function buildUnresolvedChildResultPrompts(
  shortCode: string,
  label: string,
  path: string[]
): BulkResultEnforcementChildResultPrompts {
  return {
    shortCode,
    label,
    path,
    resolvedResult: buildUnresolvedResult(shortCode),
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: null
  };
}

function buildErroredChildResultPrompts(
  shortCode: string,
  label: string,
  path: string[],
  error: string
): BulkResultEnforcementChildResultPrompts {
  return {
    shortCode,
    label,
    path,
    resolvedResult: null,
    resolvedResultLabel: null,
    promptChoices: [],
    resultPrompts: [],
    enteredResultPrompts: [],
    resolveResultError: error
  };
}

describe('ResultInformationComponent', () => {
  let fixture: ComponentFixture<ResultInformationComponent>;
  let component: ResultInformationComponent;
  let selectedResults: { id: string; shortCode: string }[];
  let deletedResultIds: string[];
  let addAnotherResultEvents: void[];
  let continueClickedEvents: CapturedResultPrompts[][];

  const unresolvedResultElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="unresolvedResult"]'));
  const errorElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="resolveResultError"]'));
  const promptsFormElements = () =>
    fixture.debugElement.queryAll(By.directive(ResultPromptsFormComponent));
  const deleteButtons = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="deleteResult"]'));
  const continueButton = () => fixture.debugElement.query(By.css('[data-test-id="continue"]'));
  const childResultLabelElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="childResultLabel"]'));
  const nhmcResultLabelElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="nhmcResultLabel"]'));
  const nhmcFindAvailableHearingElements = () =>
    fixture.debugElement.queryAll(By.css('[data-test-id="nhmcFindAvailableHearing"]'));

  beforeEach(() => {
    selectedResults = [];
    deletedResultIds = [];
    addAnotherResultEvents = [];
    continueClickedEvents = [];

    TestBed.configureTestingModule({
      imports: [ResultInformationComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultInformationComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('resultOptions', resultOptions);

    component.selectResult.subscribe(event => selectedResults.push(event));
    component.deleteResult.subscribe(id => deletedResultIds.push(id));
    component.addAnotherResult.subscribe(() => addAnotherResultEvents.push(undefined));
    component.continueClicked.subscribe(captured => continueClickedEvents.push(captured));

    fixture.detectChanges();
  });

  it('should render one row with no resolved/unresolved/error content for a single empty result', () => {
    fixture.componentRef.setInput('results', [buildEmptyResultEntry('entry-1')]);
    fixture.detectChanges();

    expect(unresolvedResultElements().length).toBe(0);
    expect(errorElements().length).toBe(0);
    expect(promptsFormElements().length).toBe(0);
    expect(deleteButtons().length).toBe(1);
  });

  it('should render the result prompts form with the resolved promptChoices and resultPrompts', () => {
    const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices, resultPrompts)
    ]);
    fixture.detectChanges();

    expect(unresolvedResultElements().length).toBe(0);
    const promptsForm: ResultPromptsFormComponent = promptsFormElements()[0].componentInstance;
    expect(promptsForm.requiredPromptChoices).toEqual(promptChoices);
    expect(promptsForm.compact).toBe(true);
  });

  it('should show an unresolved message when the parser service could not match the selected result', () => {
    fixture.componentRef.setInput('results', [buildUnresolvedResultEntry('entry-1', 'UNKNOWN')]);
    fixture.detectChanges();

    expect(unresolvedResultElements()[0].nativeElement.textContent.trim()).toBe(
      'No matching result definition found for "UNKNOWN"'
    );
    expect(promptsFormElements().length).toBe(0);
  });

  it('should show the resolve error message when the parser service fails', () => {
    fixture.componentRef.setInput('results', [
      buildErroredResultEntry('entry-1', 'TEXT', 'parse failed')
    ]);
    fixture.detectChanges();

    expect(errorElements()[0].nativeElement.textContent.trim()).toBe('parse failed');
  });

  it('should render a separate row per result, each reflecting its own state', () => {
    const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices, resultPrompts),
      buildEmptyResultEntry('entry-2')
    ]);
    fixture.detectChanges();

    expect(deleteButtons().length).toBe(2);
    expect(promptsFormElements().length).toBe(1);
    expect(unresolvedResultElements().length).toBe(0);
  });

  it('should emit selectResult with the row id and chosen shortCode', () => {
    fixture.componentRef.setInput('results', [buildEmptyResultEntry('entry-1')]);
    fixture.detectChanges();

    component.onSelectResult('entry-1', 'TEXT');

    expect(selectedResults).toEqual([{ id: 'entry-1', shortCode: 'TEXT' }]);
  });

  it('should emit deleteResult with the clicked row id when the Delete result button is used', () => {
    fixture.componentRef.setInput('results', [
      buildEmptyResultEntry('entry-1'),
      buildEmptyResultEntry('entry-2')
    ]);
    fixture.detectChanges();

    deleteButtons()[1].nativeElement.click();

    expect(deletedResultIds).toEqual(['entry-2']);
  });

  it('should emit addAnotherResult when the add another result button is used', () => {
    component.onAddAnotherResult();

    expect(addAnotherResultEvents.length).toBe(1);
  });

  it('should not emit continueClicked when a selected result has not resolved to a match', () => {
    fixture.componentRef.setInput('results', [
      buildEmptyResultEntry('entry-1'),
      buildUnresolvedResultEntry('entry-2', 'UNKNOWN')
    ]);
    fixture.detectChanges();

    component.onContinue();

    expect(continueClickedEvents).toEqual([]);
  });

  it("should not emit continueClicked while a selected result's lookup is still pending", () => {
    fixture.componentRef.setInput('results', [buildPendingResultEntry('entry-1', 'TEXT')]);
    fixture.detectChanges();

    component.onContinue();

    expect(continueClickedEvents).toEqual([]);
  });

  it("should not emit continueClicked when a selected result's lookup has failed", () => {
    fixture.componentRef.setInput('results', [
      buildErroredResultEntry('entry-1', 'TEXT', 'parse failed')
    ]);
    fixture.detectChanges();

    component.onContinue();

    expect(continueClickedEvents).toEqual([]);
  });

  it('should capture and emit the prompt values each resolved row submits on continue', () => {
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text'),
      buildEmptyResultEntry('entry-2')
    ]);
    fixture.detectChanges();

    const submittedPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    const promptsForm: ResultPromptsFormComponent = promptsFormElements()[0].componentInstance;
    jest.spyOn(promptsForm, 'submit').mockImplementation(() => {
      promptsForm.formSubmit.emit(submittedPrompts);
    });

    component.onContinue();

    expect(continueClickedEvents).toEqual([
      [{ id: 'entry-1', resultPrompts: submittedPrompts, children: [] }]
    ]);
  });

  it('should not emit continueClicked when a required prompt choice has not been filled in', fakeAsync(() => {
    const promptChoices = [buildTextPromptChoice('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices)
    ]);
    fixture.detectChanges();
    tick();

    component.onContinue();

    expect(continueClickedEvents).toEqual([]);
  }));

  it('should emit continueClicked once the previously-invalid required prompt choice is filled in', fakeAsync(() => {
    const promptChoices = [buildTextPromptChoice('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices)
    ]);
    fixture.detectChanges();
    tick();
    component.onContinue();
    expect(continueClickedEvents).toEqual([]);

    const promptsForm: ResultPromptsFormComponent = promptsFormElements()[0].componentInstance;
    jest.spyOn(promptsForm, 'isValid').mockReturnValue(true);

    component.onContinue();

    expect(continueClickedEvents.length).toBe(1);
  }));

  describe('mandatory children', () => {
    it('should not render mandatory children until the parent required prompts are answered', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])]
        )
      ]);
      fixture.detectChanges();

      expect(childResultLabelElements().length).toBe(0);
      expect(promptsFormElements().length).toBe(1);
    });

    it('should render mandatory children immediately when the result was already validly answered (e.g. navigating back)', () => {
      const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
      const enteredResultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          promptChoices,
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])],
          enteredResultPrompts
        )
      ]);
      fixture.detectChanges();

      expect(childResultLabelElements().length).toBe(1);
    });

    it('should render mandatory children once the parent form reports it is valid', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])]
        )
      ]);
      fixture.detectChanges();
      expect(childResultLabelElements().length).toBe(0);

      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      expect(childResultLabelElements().length).toBe(1);
    });

    it('should hide mandatory children again if the parent form becomes invalid', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();
      expect(childResultLabelElements().length).toBe(1);

      component.onParentFormValidityChange('entry-1', false);
      fixture.detectChanges();

      expect(childResultLabelElements().length).toBe(0);
    });

    it('should render a resolved non-NHMC child with its own heading and prompts form', () => {
      const childPromptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
      const childResultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [
            buildChildResultPrompts(
              'child',
              'Child result',
              ['child'],
              childPromptChoices,
              childResultPrompts
            )
          ]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      expect(childResultLabelElements()[0].nativeElement.textContent.trim()).toBe('Child result');
      expect(promptsFormElements().length).toBe(2);
      const childForm: ResultPromptsFormComponent = promptsFormElements()[1].componentInstance;
      expect(childForm.requiredPromptChoices).toEqual(childPromptChoices);
      expect(nhmcResultLabelElements().length).toBe(0);
    });

    it('should render an unresolved child message', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildUnresolvedChildResultPrompts('unknown', 'Unknown child', ['unknown'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      expect(childResultLabelElements()[0].nativeElement.textContent.trim()).toBe('Unknown child');
      expect(unresolvedResultElements()[0].nativeElement.textContent.trim()).toBe(
        'No matching result definition found for "unknown"'
      );
    });

    it('should render a child resolve error message', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildErroredChildResultPrompts('child', 'Child result', ['child'], 'child parse failed')]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      expect(errorElements()[0].nativeElement.textContent.trim()).toBe('child parse failed');
    });

    it('should render the NHMC label and a mock "Find an available hearing" link instead of a prompts form', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('nhmc', "Next hearing in magistrates' court", ['nhmc'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      expect(childResultLabelElements()[0].nativeElement.textContent.trim()).toBe(
        "Next hearing in magistrates' court"
      );
      expect(nhmcResultLabelElements().length).toBe(0);
      expect(nhmcFindAvailableHearingElements().length).toBe(1);
      expect(promptsFormElements().length).toBe(1);
    });

    it('should not navigate anywhere when the mock "Find an available hearing" link is clicked', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('nhmc', "Next hearing in magistrates' court", ['nhmc'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      const link = nhmcFindAvailableHearingElements()[0];
      const clickEvent = new MouseEvent('click', { cancelable: true });
      link.nativeElement.dispatchEvent(clickEvent);

      expect(clickEvent.defaultPrevented).toBe(true);
    });

    it('should capture and emit prompt values from both the parent and a resolved child on continue', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      const parentPrompts = [buildDraftResultPrompt('ref-parent', 'Parent prompt')];
      const childPrompts = [buildDraftResultPrompt('ref-child', 'Child prompt')];
      const [parentForm, childForm] = promptsFormElements().map(
        element => element.componentInstance as ResultPromptsFormComponent
      );
      jest.spyOn(parentForm, 'submit').mockImplementation(() => {
        parentForm.formSubmit.emit(parentPrompts);
      });
      jest.spyOn(childForm, 'submit').mockImplementation(() => {
        childForm.formSubmit.emit(childPrompts);
      });

      component.onContinue();

      expect(continueClickedEvents).toEqual([
        [
          {
            id: 'entry-1',
            resultPrompts: parentPrompts,
            children: [{ path: ['child'], resultPrompts: childPrompts }]
          }
        ]
      ]);
    });

    it('should not emit continueClicked until both the parent and its mandatory child have resolved, even if the parent resolves first', () => {
      fixture.componentRef.setInput('results', [buildPendingResultEntry('entry-1', 'AECB')]);
      fixture.detectChanges();

      component.onContinue();
      expect(continueClickedEvents).toEqual([]);

      fixture.componentRef.setInput('results', [
        {
          ...buildResolvedResultEntry('entry-1', 'AECB', 'Adjournment (bulk enforcement case)'),
          childrenResolved: false
        }
      ]);
      fixture.detectChanges();

      component.onContinue();
      expect(continueClickedEvents).toEqual([]);

      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [buildChildResultPrompts('child', 'Child result', ['child'])]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      const parentPrompts = [buildDraftResultPrompt('ref-parent', 'Parent prompt')];
      const childPrompts = [buildDraftResultPrompt('ref-child', 'Child prompt')];
      const [parentForm, childForm] = promptsFormElements().map(
        element => element.componentInstance as ResultPromptsFormComponent
      );
      jest.spyOn(parentForm, 'submit').mockImplementation(() => {
        parentForm.formSubmit.emit(parentPrompts);
      });
      jest.spyOn(childForm, 'submit').mockImplementation(() => {
        childForm.formSubmit.emit(childPrompts);
      });

      component.onContinue();

      expect(continueClickedEvents).toEqual([
        [
          {
            id: 'entry-1',
            resultPrompts: parentPrompts,
            children: [{ path: ['child'], resultPrompts: childPrompts }]
          }
        ]
      ]);
    });
  });

  it('should disable the Continue button when canContinue is false', () => {
    fixture.componentRef.setInput('canContinue', false);
    fixture.detectChanges();

    expect(continueButton().nativeElement.disabled).toBe(true);
  });

  it('should enable the Continue button when canContinue is true', () => {
    fixture.componentRef.setInput('canContinue', true);
    fixture.detectChanges();

    expect(continueButton().nativeElement.disabled).toBe(false);
  });
});
