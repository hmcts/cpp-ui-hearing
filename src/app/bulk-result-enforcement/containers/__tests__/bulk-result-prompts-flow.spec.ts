import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { SchedulingService } from '@cpp/scheduling';
import { provideMockStore } from '@ngrx/store/testing';
import { of } from 'rxjs';
import { AttendanceTypeEnum } from '../../../core';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import {
  ChildResultDefinition,
  PromptChoice,
  ResolvedParsedResult
} from '../../../results/results.interfaces';
import { ResultInformationComponent } from '../../components';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { BulkResultEnforcementStore } from '../../state';
import { CheckBulkResultSelectionContainer } from '../check-bulk-result-selection.container';
import { ResultSelectedHearingsContainer } from '../result-selected-hearings.container';

const text = (promptRef: string, required: boolean, maxLength: string): PromptChoice => ({
  type: 'TXT',
  code: promptRef,
  promptRef,
  label: promptRef,
  promptOrder: 1,
  required,
  minLength: '1',
  maxLength
});

const definition = (
  shortCode: string,
  promptChoices: PromptChoice[],
  childResultDefinitions: ChildResultDefinition[] = []
): ResolvedParsedResult => ({
  orderedDate: '2026-12-14',
  originalText: shortCode,
  resultDefinitionId: `id-${shortCode}`,
  label: shortCode,
  shortCode: shortCode.toLowerCase(),
  resultLevel: 'C',
  category: 'F',
  excludedFromResults: false,
  promptChoices,
  conditionalMandatory: false,
  unresolvedParts: [],
  resolvedResultPrompts: [],
  childResultDefinitions
});

const DEFINITIONS: Record<string, ResolvedParsedResult> = {
  ACNOTE: definition(
    'ACNOTE',
    [1, 2, 3, 4, 5, 6].map(line => text(`line${line}`, line === 1, '28'))
  ),
  BWTD: definition('BWTD', [text('bail', true, '200'), text('reasons', false, '4000')]),
  AECB: definition(
    'AECB',
    [
      {
        type: 'BOOLEAN',
        code: 'attend',
        promptRef: 'attend',
        label: 'attend',
        promptOrder: 1,
        required: true
      }
    ],
    [
      {
        code: 'code-nhmc',
        shortCode: 'nhmc',
        label: 'Next hearing',
        ruleType: 'mandatory',
        excludedFromResults: false
      }
    ]
  ),
  nhmc: definition('nhmc', [text('HDATE', true, '10')])
};

describe('Entering several bulk results across pages', () => {
  const submitBatch = jest.fn();
  const navigate = jest.fn();
  let page: ComponentFixture<ResultSelectedHearingsContainer>;

  const settle = () => {
    page.detectChanges();
    tick();
    page.detectChanges();
    tick();
    page.detectChanges();
  };
  const openPage = () => {
    page = TestBed.createComponent(ResultSelectedHearingsContainer);
    settle();
  };
  const formWith = (promptRef: string): NgForm =>
    page.debugElement
      .queryAll(By.directive(NgForm))
      .map(element => element.injector.get(NgForm))
      .find(form => promptRef in form.controls);
  const enter = (values: Record<string, unknown>) => {
    Object.keys(values).forEach(promptRef => {
      formWith(promptRef).controls[promptRef].setValue(values[promptRef]);
      settle();
    });
  };
  const click = (testId: string) => {
    page.nativeElement.querySelector(`[data-test-id="${testId}"]`).click();
    settle();
  };
  // Leaves for the scheduling pages, allocates a hearing and comes back.
  const allocateHearing = () => {
    click('nhmcFindAvailableHearing');
    expect(navigate).toHaveBeenLastCalledWith(['..', 'court-selection'], expect.anything());
    page.destroy();
    const store = TestBed.inject(BulkResultEnforcementStore);
    const { id, path } = store.pendingTarget();
    store.setResultPrompts(
      id,
      [{ type: 'TXT', promptId: 'HDATE', promptRef: 'HDATE', label: 'HDATE', value: '2027-01-04' }],
      path
    );
    openPage();
  };
  const selectResults = (...shortCodes: string[]) => {
    shortCodes.forEach((shortCode, index) => {
      if (index > 0) {
        page.componentInstance.onAddAnotherResult();
      }
      page.componentInstance.onSelectResult(page.componentInstance.results()[index].id, shortCode);
      settle();
    });
  };

  beforeEach(() => {
    submitBatch.mockReset().mockReturnValue(of({}));
    navigate.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      imports: [ResultSelectedHearingsContainer, CheckBulkResultSelectionContainer],
      providers: [
        BulkResultEnforcementStore,
        provideMockStore({ initialState: { referenceData: { organisationUnits: [] } } }),
        { provide: BulkResultEnforcementService, useValue: { submitBatch } },
        {
          provide: NotepadParserService,
          useValue: {
            fetchParsedResultDefinition: ({ shortCode }: { shortCode: string }) =>
              of(DEFINITIONS[shortCode])
          }
        },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
      ]
    });
  });

  it.each([
    ['an optional line is too long', { line1: 'One', line2: 'x'.repeat(29), line6: 'Six' }],
    ['the required line is still blank', { line1: null, line2: 'Two', line6: 'Six' }]
  ])(
    'keeps unfinished answers while a hearing is allocated when %s',
    fakeAsync((_: string, answers: Record<string, string | null>) => {
      openPage();
      selectResults('ACNOTE', 'AECB');
      enter({ ...answers, attend: true });

      allocateHearing();

      const { line1, line2, line6 } = formWith('line1').value;
      expect({ line1: line1 || null, line2, line6 }).toEqual(answers);
      expect(page.nativeElement.querySelector('details').open).toBe(true);
      click('continue');
      expect(navigate).not.toHaveBeenCalledWith(
        ['..', 'check-result-selection'],
        expect.anything()
      );
    })
  );

  it("doesn't carry answers over to a different result chosen on the same row", fakeAsync(() => {
    openPage();
    selectResults('BWTD', 'AECB');
    enter({ bail: 'Attend at 10am' });
    click('continue');
    expect(navigate).not.toHaveBeenCalled();
    const [{ id }] = page.componentInstance.results();

    page.debugElement
      .query(By.directive(ResultInformationComponent))
      .componentInstance.onSelectResult(id, 'ACNOTE');
    settle();
    enter({ line2: 'Two', attend: true });
    allocateHearing();

    const [{ enteredResultPrompts, resultPrompts }] = page.componentInstance.results();
    expect(enteredResultPrompts).toEqual([]);
    expect(resultPrompts.map(({ promptRef }) => promptRef)).toEqual(['line2']);
  }));

  it('keeps unfinished edits to saved answers, without treating them as validated', fakeAsync(() => {
    openPage();
    selectResults('ACNOTE', 'AECB');
    enter({ line1: 'Saved', line2: 'Saved two', attend: true });
    allocateHearing();
    click('continue');
    page.destroy();
    openPage();
    enter({ line1: 'Edited', line2: 'x'.repeat(29) });

    allocateHearing();

    expect(formWith('line1').value).toMatchObject({ line1: 'Edited', line2: 'x'.repeat(29) });
    expect(
      page.componentInstance.results()[0].enteredResultPrompts.map(({ value }) => value)
    ).toEqual(['Saved', 'Saved two']);
  }));

  it('carries ACNOTE, a warrant and AECB through allocation, review, Back and submission', fakeAsync(() => {
    openPage();
    selectResults('ACNOTE', 'BWTD', 'AECB');
    enter({
      line1: 'One ',
      line2: 'x'.repeat(29),
      line6: 'Six',
      bail: 'Attend at 10am',
      reasons: 'Unpaid fine',
      attend: true
    });
    allocateHearing();
    enter({ line2: 'Two' });
    click('continue');
    expect(navigate).toHaveBeenLastCalledWith(['..', 'check-result-selection'], expect.anything());
    page.destroy();

    const review = TestBed.createComponent(CheckBulkResultSelectionContainer);
    const reviewed = review.componentInstance
      .resultInformationGroups()
      .map(({ rows }) => rows.map(({ label, value }) => `${label}: ${value}`));
    expect(reviewed[0]).toEqual(['Result: ACNOTE', 'line1: One ', 'line2: Two', 'line6: Six']);
    expect(reviewed[1]).toEqual(['Result: BWTD', 'bail: Attend at 10am', 'reasons: Unpaid fine']);
    expect(reviewed[2]).toContain('HDATE: 2027-01-04');
    review.destroy();

    openPage();
    expect(formWith('line1').value).toMatchObject({ line1: 'One ', line2: 'Two', line6: 'Six' });
    expect(formWith('bail').value).toEqual({ bail: 'Attend at 10am', reasons: 'Unpaid fine' });
    click('continue');

    const store = TestBed.inject(BulkResultEnforcementStore);
    store.setAttendanceType(AttendanceTypeEnum.NOT_PRESENT);
    store.submitBatch();
    const [{ template }] = submitBatch.mock.calls[0];
    expect(
      template.map((line: any) => [line.shortCode, line.prompts.map((prompt: any) => prompt.value)])
    ).toEqual([
      ['ACNOTE', ['One', 'Two', 'Six']],
      ['BWTD', ['Attend at 10am', 'Unpaid fine']],
      ['AECB', ['true']],
      ['nhmc', ['2027-01-04']]
    ]);
  }));
});
