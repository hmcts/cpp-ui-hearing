import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideMockStore } from '@ngrx/store/testing';
import { SelectOption, ValidationError } from '@cpp/pdk';
import { ResultPromptsFormComponent } from '../../../../results/enter-results/result-prompts-form/result-prompts-form.component';
import {
  BooleanPromptChoice,
  DraftResultPrompt,
  PromptChoice,
  ResolvedParsedResult,
  UnresolvedParsedResult
} from '../../../../results/results.interfaces';
import {
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementResolvedResult
} from '../../../model';
import {
  CapturedResultPrompts,
  FindAvailableHearingEvent,
  ResultInformationComponent
} from '../result-information.component';

const originalNgAfterViewInit = ResultPromptsFormComponent.prototype.ngAfterViewInit;
const originalSubmit = ResultPromptsFormComponent.prototype.submit;
const originalIsValid = ResultPromptsFormComponent.prototype.isValid;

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
  resultPrompts: DraftResultPrompt[] = [],
  enteredResultPrompts: DraftResultPrompt[] = []
): BulkResultEnforcementChildResultPrompts {
  return {
    shortCode,
    label,
    path,
    resolvedResult: buildResolvedResult(shortCode, label, promptChoices, resultPrompts),
    resolvedResultLabel: label,
    promptChoices,
    resultPrompts,
    enteredResultPrompts,
    resolveResultError: null
  };
}

describe('ResultInformationComponent with the real prompts form', () => {
  it("keeps a child result's answers while an optional parent prompt is invalid", fakeAsync(() => {
    TestBed.configureTestingModule({ imports: [ResultInformationComponent] });
    const text = (promptRef: string, required: boolean): PromptChoice => ({
      type: 'TXT',
      code: promptRef,
      promptRef,
      label: promptRef,
      promptOrder: 1,
      required,
      maxLength: '28'
    });
    const child = {
      ...buildChildResultPrompts('CHILD', 'Child', ['CHILD']),
      promptChoices: [text('childText', true)]
    };
    const fixture = TestBed.createComponent(ResultInformationComponent);
    const submitted = jest.fn();
    fixture.componentInstance.continueClicked.subscribe(submitted);
    fixture.componentRef.setInput('canContinue', true);
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry(
        'entry-1',
        'PARENT',
        'Parent',
        [text('required', true), text('optional', false)],
        [],
        [child]
      )
    ]);
    const settle = () => {
      fixture.detectChanges();
      tick();
      fixture.detectChanges();
      tick();
    };
    const forms = () =>
      fixture.debugElement
        .queryAll(By.directive(NgForm))
        .map(element => element.injector.get(NgForm));
    const setValue = (form: NgForm, promptRef: string, value: string) => {
      form.controls[promptRef].setValue(value);
      settle();
    };
    settle();
    expect(forms()).toHaveLength(1);
    setValue(forms()[0], 'required', 'answer');
    setValue(forms()[1], 'childText', 'child answer');

    setValue(forms()[0], 'optional', 'x'.repeat(29));
    expect(forms()[1].value).toEqual({ childText: 'child answer' });
    fixture.componentInstance.onContinue();
    expect(submitted).not.toHaveBeenCalled();

    setValue(forms()[0], 'optional', 'x'.repeat(28));
    fixture.componentInstance.onContinue();
    expect(submitted.mock.calls[0][0][0].children[0].resultPrompts).toEqual([
      expect.objectContaining({ promptRef: 'childText', value: 'child answer' })
    ]);
  }));

  it('captures optional BWTD fields on Continue and reopens them on return', fakeAsync(() => {
    TestBed.configureTestingModule({
      imports: [ResultInformationComponent],
      providers: [
        provideMockStore({
          initialState: {
            referenceData: {
              organisationUnits: [{ oucodeL3Name: 'North', courtrooms: [{ courtroomName: '1' }] }]
            }
          }
        })
      ]
    });
    const choices: PromptChoice[] = [
      {
        type: 'TXT',
        code: 'court',
        promptRef: 'hCHOUSEOrganisationName',
        label: 'Courthouse',
        promptOrder: 1,
        required: true
      },
      {
        type: 'TIME',
        code: 'time',
        promptRef: 'timeOfHearing',
        label: 'Time of hearing',
        promptOrder: 2,
        required: false
      },
      {
        type: 'HCROOM',
        code: 'room',
        promptRef: 'HCROOM',
        label: 'Courtroom',
        promptOrder: 3,
        required: false
      },
      {
        type: 'TXT',
        code: 'reasons',
        promptRef: 'reasons',
        label: 'Reasons',
        promptOrder: 4,
        required: false,
        maxLength: '4000'
      }
    ];
    const render = (prompts: DraftResultPrompt[] = []) => {
      const fixture = TestBed.createComponent(ResultInformationComponent);
      fixture.componentRef.setInput('canContinue', true);
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry('entry-1', 'BWTD', 'Warrant', choices, prompts, [], prompts)
      ]);
      fixture.detectChanges();
      tick();
      fixture.detectChanges();
      return fixture;
    };
    const fixture = render();
    const submitted = jest.fn();
    fixture.componentInstance.continueClicked.subscribe(submitted);
    fixture.nativeElement.querySelector('summary').click();
    const form = fixture.debugElement.query(By.directive(NgForm)).injector.get(NgForm);
    const values = {
      hCHOUSEOrganisationName: 'North',
      timeOfHearing: '09:30',
      HCROOM: '1',
      reasons: 'Warrant reasons'
    };
    form.setValue(values);
    fixture.detectChanges();
    tick();
    fixture.nativeElement.querySelector('[data-test-id="continue"]').click();
    expect(submitted).toHaveBeenCalledTimes(1);
    const saved = submitted.mock.calls[0][0][0].resultPrompts;
    expect(saved).toEqual(
      choices.map(choice =>
        expect.objectContaining({
          promptId: choice.code,
          value: values[choice.promptRef as keyof typeof values]
        })
      )
    );
    fixture.destroy();

    const returned = render(saved);
    expect(returned.nativeElement.querySelector('details').open).toBe(true);
    expect(returned.debugElement.query(By.directive(NgForm)).injector.get(NgForm).value).toEqual(
      values
    );
  }));
});

describe('ResultInformationComponent', () => {
  let fixture: ComponentFixture<ResultInformationComponent>;
  let component: ResultInformationComponent;
  let selectedResults: { id: string; shortCode: string }[];
  let deletedResultIds: string[];
  let addAnotherResultEvents: void[];
  let continueClickedEvents: CapturedResultPrompts[][];
  let findAvailableHearingEvents: FindAvailableHearingEvent[];

  // The component tracks its rendered ResultPromptsFormComponent instances
  // internally via a private viewChildren signal - reading it directly (rather
  // than re-querying the DOM for the same components) is how its onContinue()
  // collaboration with those real children is exercised without asserting on
  // markup.
  const promptsForms = (): ResultPromptsFormComponent[] =>
    (component as unknown as { promptsForms: () => ResultPromptsFormComponent[] }).promptsForms();

  beforeEach(() => {
    selectedResults = [];
    deletedResultIds = [];
    addAnotherResultEvents = [];
    continueClickedEvents = [];
    findAvailableHearingEvents = [];

    // ResultPromptsFormComponent belongs to a different feature, has its own
    // dedicated test suite, and depends on a real NgForm. Rather than
    // replacing it with a separate mock class (which Angular's view queries
    // do not treat as interchangeable with the real component it stands in
    // for), its own template is overridden to empty so no NgForm is ever
    // created, and the NgForm-dependent methods are stubbed on its prototype.
    // Plain functions are used here (not jest.spyOn) so that an individual
    // test's own jest.spyOn(instance, ...) on a specific row's form creates
    // a genuine per-instance spy - spying the prototype with jest.spyOn here
    // instead would make every instance share that one mock function, so two
    // rows "spied" independently would silently collapse into one.
    ResultPromptsFormComponent.prototype.ngAfterViewInit = () => {};
    ResultPromptsFormComponent.prototype.submit = () => {};
    ResultPromptsFormComponent.prototype.isValid = () => true;

    TestBed.configureTestingModule({
      imports: [ResultInformationComponent],
      teardown: { destroyAfterEach: false }
    })
      .overrideComponent(ResultPromptsFormComponent, {
        set: { template: '' }
      })
      .compileComponents();

    fixture = TestBed.createComponent(ResultInformationComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('resultOptions', resultOptions);

    component.selectResult.subscribe(event => selectedResults.push(event));
    component.deleteResult.subscribe(id => deletedResultIds.push(id));
    component.addAnotherResult.subscribe(() => addAnotherResultEvents.push(undefined));
    component.continueClicked.subscribe(captured => continueClickedEvents.push(captured));
    component.findAvailableHearing.subscribe(event => findAvailableHearingEvents.push(event));

    fixture.detectChanges();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    ResultPromptsFormComponent.prototype.ngAfterViewInit = originalNgAfterViewInit;
    ResultPromptsFormComponent.prototype.submit = originalSubmit;
    ResultPromptsFormComponent.prototype.isValid = originalIsValid;
  });

  it('should not instantiate a prompts form for an empty result', () => {
    fixture.componentRef.setInput('results', [buildEmptyResultEntry('entry-1')]);
    fixture.detectChanges();

    expect(promptsForms().length).toBe(0);
  });

  it('should pass the resolved promptChoices and resultPrompts to the prompts form', () => {
    const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices, resultPrompts)
    ]);
    fixture.detectChanges();

    expect(promptsForms()[0].requiredPromptChoices).toEqual(promptChoices);
    expect(promptsForms()[0].includeSaveDraftResult).toBe(false);
  });

  it('should not instantiate a prompts form when the parser service could not match the selected result', () => {
    fixture.componentRef.setInput('results', [buildUnresolvedResultEntry('entry-1', 'UNKNOWN')]);
    fixture.detectChanges();

    expect(promptsForms().length).toBe(0);
  });

  it('should render a separate prompts form per resolved row, independent of other rows', () => {
    const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
    const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text', promptChoices, resultPrompts),
      buildEmptyResultEntry('entry-2')
    ]);
    fixture.detectChanges();

    expect(promptsForms().length).toBe(1);
  });

  it('should emit selectResult with the row id and chosen shortCode', () => {
    fixture.componentRef.setInput('results', [buildEmptyResultEntry('entry-1')]);
    fixture.detectChanges();

    component.onSelectResult('entry-1', 'TEXT');

    expect(selectedResults).toEqual([{ id: 'entry-1', shortCode: 'TEXT' }]);
  });

  it('should emit deleteResult with the given row id when onDeleteResult is called', () => {
    component.onDeleteResult('entry-2');

    expect(deletedResultIds).toEqual(['entry-2']);
  });

  it('should emit addAnotherResult when onAddAnotherResult is called', () => {
    component.onAddAnotherResult();

    expect(addAnotherResultEvents.length).toBe(1);
  });

  it('should emit findAvailableHearing with the row id and an empty path for a parent result', () => {
    component.onFindAvailableHearing('entry-1', []);

    expect(findAvailableHearingEvents).toEqual([{ id: 'entry-1', path: [], capturedResults: [] }]);
  });

  it('should emit findAvailableHearing with the row id and the child path for a child result', () => {
    component.onFindAvailableHearing('entry-1', ['child']);

    expect(findAvailableHearingEvents).toEqual([
      { id: 'entry-1', path: ['child'], capturedResults: [] }
    ]);
  });

  it('should submit any rendered prompts forms and include their captured values when finding an available hearing', () => {
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry('entry-1', 'TEXT', 'Text'),
      buildEmptyResultEntry('entry-2')
    ]);
    fixture.detectChanges();

    const submittedPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
    const promptsForm = promptsForms()[0];
    jest.spyOn(promptsForm, 'submit').mockImplementation(() => {
      promptsForm.formSubmit.emit(submittedPrompts);
    });

    component.onFindAvailableHearing('entry-2', []);

    expect(findAvailableHearingEvents).toEqual([
      {
        id: 'entry-2',
        path: [],
        capturedResults: [{ id: 'entry-1', resultPrompts: submittedPrompts, children: [] }]
      }
    ]);
  });

  it("should preserve a top-level NHMC result's entered prompts on continue, since it has no form to capture from", () => {
    const allocatedHearingPrompts = [buildDraftResultPrompt('HDATE', 'Date of hearing')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry(
        'entry-1',
        'NHMC',
        "Next hearing in magistrates' court",
        [],
        [],
        [],
        allocatedHearingPrompts
      )
    ]);
    fixture.detectChanges();

    component.onContinue();

    expect(continueClickedEvents).toEqual([
      [{ id: 'entry-1', resultPrompts: allocatedHearingPrompts, children: [] }]
    ]);
  });

  it("should preserve a top-level NHMC result's entered prompts when finding an available hearing for a different result", () => {
    const allocatedHearingPrompts = [buildDraftResultPrompt('HDATE', 'Date of hearing')];
    fixture.componentRef.setInput('results', [
      buildResolvedResultEntry(
        'entry-1',
        'NHMC',
        "Next hearing in magistrates' court",
        [],
        [],
        [],
        allocatedHearingPrompts
      ),
      buildResolvedResultEntry(
        'entry-2',
        'AECB',
        'Adjournment (bulk enforcement case)',
        [],
        [],
        [buildChildResultPrompts('nhmc', "Next hearing in magistrates' court", ['nhmc'])]
      )
    ]);
    fixture.detectChanges();

    component.onFindAvailableHearing('entry-2', ['nhmc']);

    expect(findAvailableHearingEvents).toEqual([
      {
        id: 'entry-2',
        path: ['nhmc'],
        capturedResults: [
          { id: 'entry-1', resultPrompts: allocatedHearingPrompts, children: [] },
          { id: 'entry-2', resultPrompts: [], children: [{ path: ['nhmc'], resultPrompts: [] }] }
        ]
      }
    ]);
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
    const promptsForm = promptsForms()[0];
    jest.spyOn(promptsForm, 'submit').mockImplementation(() => {
      promptsForm.formSubmit.emit(submittedPrompts);
    });

    component.onContinue();

    expect(continueClickedEvents).toEqual([
      [{ id: 'entry-1', resultPrompts: submittedPrompts, children: [] }]
    ]);
  });

  it('should not emit continueClicked when the rendered prompts form reports it is invalid', () => {
    fixture.componentRef.setInput('results', [buildResolvedResultEntry('entry-1', 'TEXT', 'Text')]);
    fixture.detectChanges();
    jest.spyOn(promptsForms()[0], 'isValid').mockReturnValue(false);

    component.onContinue();

    expect(continueClickedEvents).toEqual([]);
  });

  it('should emit continueClicked once the previously-invalid prompts form reports it is valid', () => {
    fixture.componentRef.setInput('results', [buildResolvedResultEntry('entry-1', 'TEXT', 'Text')]);
    fixture.detectChanges();
    const isValidSpy = jest.spyOn(promptsForms()[0], 'isValid').mockReturnValue(false);

    component.onContinue();
    expect(continueClickedEvents).toEqual([]);

    isValidSpy.mockReturnValue(true);
    component.onContinue();

    expect(continueClickedEvents.length).toBe(1);
  });

  describe('mandatory children visibility', () => {
    it('should not show mandatory children until the parent required prompts are answered', () => {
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

      expect(component.showChildrenFor('entry-1')).toBe(false);
    });

    it('should show mandatory children immediately when the result was already validly answered (e.g. navigating back)', () => {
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

      expect(component.showChildrenFor('entry-1')).toBe(true);
    });

    it('should show mandatory children once the parent form reports it is valid', () => {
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
      expect(component.showChildrenFor('entry-1')).toBe(false);

      component.onParentFormValidityChange('entry-1', true);

      expect(component.showChildrenFor('entry-1')).toBe(true);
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
      expect(component.showChildrenFor('entry-1')).toBe(true);

      component.onParentFormValidityChange('entry-1', false);

      expect(component.showChildrenFor('entry-1')).toBe(false);
    });

    it('should instantiate a prompts form for a resolved non-NHMC child once it becomes visible', () => {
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

      expect(promptsForms().length).toBe(2);
      expect(promptsForms()[1].requiredPromptChoices).toEqual(childPromptChoices);
    });

    it('should build the missing-hearing id without CSS-special characters, even for a multi-segment path', () => {
      const id = component.nhmcErrorId('entry-1', ['nhmc', 'grandchild-nhmc']);

      expect(id).toBe('missing-hearing-entry-1-nhmc-grandchild-nhmc');
      expect(id).not.toContain('>');
    });

    it('should not instantiate a prompts form for an NHMC child even once visible', () => {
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

      expect(component.showChildrenFor('entry-1')).toBe(true);
      expect(promptsForms().length).toBe(1);
    });

    it('should surface a validation error instead of continuing when an NHMC child has no hearing allocated, and continue once one is allocated', () => {
      const errorEvents: (ValidationError[] | null)[] = [];
      component.errors.subscribe(event => errorEvents.push(event));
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

      component.onContinue();
      expect(continueClickedEvents).toEqual([]);
      expect(errorEvents[errorEvents.length - 1]).toEqual([
        {
          id: expect.any(String),
          message: 'Select a next hearing for Adjournment (bulk enforcement case)'
        }
      ]);

      const allocatedHearingPrompts = [buildDraftResultPrompt('HDATE', 'Date of hearing')];
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry(
          'entry-1',
          'AECB',
          'Adjournment (bulk enforcement case)',
          [],
          [],
          [
            buildChildResultPrompts(
              'nhmc',
              "Next hearing in magistrates' court",
              ['nhmc'],
              [],
              [],
              allocatedHearingPrompts
            )
          ]
        )
      ]);
      fixture.detectChanges();
      component.onParentFormValidityChange('entry-1', true);
      fixture.detectChanges();

      const [parentForm] = promptsForms();
      const parentPrompts = [buildDraftResultPrompt('ref-parent', 'Parent prompt')];
      jest.spyOn(parentForm, 'submit').mockImplementation(() => {
        parentForm.formSubmit.emit(parentPrompts);
      });

      component.onContinue();

      expect(continueClickedEvents).toEqual([
        [
          {
            id: 'entry-1',
            resultPrompts: parentPrompts,
            children: [{ path: ['nhmc'], resultPrompts: allocatedHearingPrompts }]
          }
        ]
      ]);
      expect(errorEvents[errorEvents.length - 1]).toBeNull();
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
      const [parentForm, childForm] = promptsForms();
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
      const [parentForm, childForm] = promptsForms();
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

  describe('errors', () => {
    let errorEvents: (ValidationError[] | null)[];

    beforeEach(() => {
      errorEvents = [];
      component.errors.subscribe(event => errorEvents.push(event));
    });

    it('should combine validation errors emitted by the parent and a child form', () => {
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
      const [parentForm, childForm] = promptsForms();
      const parentError: ValidationError = {
        id: 'parent-error',
        message: 'Enter account note line 1'
      };
      const childError: ValidationError = { id: 'child-error', message: 'Enter child field' };

      parentForm.errors.emit([parentError]);
      childForm.errors.emit([childError]);

      expect(errorEvents[errorEvents.length - 1]).toEqual([parentError, childError]);
    });

    it('should reset to null once every form reports no errors', () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry('entry-1', 'AECB', 'Adjournment (bulk enforcement case)')
      ]);
      fixture.detectChanges();
      const [parentForm] = promptsForms();
      parentForm.errors.emit([{ id: 'parent-error', message: 'Enter account note line 1' }]);
      expect(errorEvents[errorEvents.length - 1]).not.toBeNull();

      parentForm.errors.emit(null);

      expect(errorEvents[errorEvents.length - 1]).toBeNull();
    });

    it("should clear a deleted result's form errors from the aggregated output", () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry('entry-1', 'AECB', 'Adjournment (bulk enforcement case)')
      ]);
      fixture.detectChanges();
      const [parentForm] = promptsForms();
      parentForm.errors.emit([{ id: 'parent-error', message: 'Enter account note line 1' }]);
      expect(errorEvents[errorEvents.length - 1]).not.toBeNull();

      component.onDeleteResult('entry-1');

      expect(errorEvents[errorEvents.length - 1]).toBeNull();
    });

    it("should clear a result's form errors when its selected result changes", () => {
      fixture.componentRef.setInput('results', [
        buildResolvedResultEntry('entry-1', 'AECB', 'Adjournment (bulk enforcement case)')
      ]);
      fixture.detectChanges();
      const [parentForm] = promptsForms();
      parentForm.errors.emit([{ id: 'parent-error', message: 'Enter account note line 1' }]);
      expect(errorEvents[errorEvents.length - 1]).not.toBeNull();

      component.onSelectResult('entry-1', 'TEXT');

      expect(errorEvents[errorEvents.length - 1]).toBeNull();
    });

    it("should clear a deleted result's child form errors from the aggregated output", () => {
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
      const [, childForm] = promptsForms();
      childForm.errors.emit([{ id: 'child-error', message: 'Enter child field' }]);
      expect(errorEvents[errorEvents.length - 1]).not.toBeNull();

      component.onDeleteResult('entry-1');

      expect(errorEvents[errorEvents.length - 1]).toBeNull();
    });
  });
});
