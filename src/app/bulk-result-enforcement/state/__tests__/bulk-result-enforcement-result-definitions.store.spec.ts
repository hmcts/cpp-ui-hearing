import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { Observable, of, throwError } from 'rxjs';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import {
  BooleanPromptChoice,
  ChildResultDefinition,
  DraftResultPrompt,
  ResolvedParsedResult,
  UnresolvedParsedResult
} from '../../../results/results.interfaces';
import { BulkResultEnforcementResultDefinition } from '../../model';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';
import { withBulkResultEnforcementResultDefinitions } from '../bulk-result-enforcement-result-definitions.store';

function buildResultDefinition(
  shortCode: string,
  label: string,
  category: BulkResultEnforcementResultDefinition['category'] = 'A'
): BulkResultEnforcementResultDefinition {
  return {
    id: `id-${shortCode}`,
    label,
    shortCode,
    category
  };
}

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
  promptChoices: BooleanPromptChoice[] = [],
  resolvedResultPrompts: DraftResultPrompt[] = [],
  childResultDefinitions: ChildResultDefinition[] = []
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
    resolvedResultPrompts,
    childResultDefinitions
  };
}

function buildChildResultDefinition(
  shortCode: string,
  label: string,
  ruleType: ChildResultDefinition['ruleType'] = 'mandatory'
): ChildResultDefinition {
  return {
    code: `code-${shortCode}`,
    shortCode,
    label,
    ruleType,
    excludedFromResults: false
  };
}

function buildUnresolvedResult(originalText: string): UnresolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText,
    unresolvedParts: []
  };
}

describe('withBulkResultEnforcementResultDefinitions', () => {
  const StoreClass = signalStore(withBulkResultEnforcementResultDefinitions());
  type ResultDefinitionsTestStore = InstanceType<typeof StoreClass>;
  let store: ResultDefinitionsTestStore;
  let bulkResultEnforcementService: jest.Mocked<
    Pick<BulkResultEnforcementService, 'getBulkResultEnforcemenrtResultDefinitions'>
  >;
  let notepadParserService: jest.Mocked<Pick<NotepadParserService, 'fetchParsedResultDefinition'>>;

  beforeEach(() => {
    bulkResultEnforcementService = { getBulkResultEnforcemenrtResultDefinitions: jest.fn() };
    notepadParserService = { fetchParsedResultDefinition: jest.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: BulkResultEnforcementService, useValue: bulkResultEnforcementService },
        { provide: NotepadParserService, useValue: notepadParserService },
        StoreClass
      ],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should create the store with no result definitions', () => {
    expect(store.resultDefinitions()).toEqual([]);
    expect(store.hasResultDefinitions('2028-10-10')).toBe(false);
  });

  it('should start with a single empty result entry', () => {
    expect(store.resolvedResultEntries()).toHaveLength(1);
    expect(store.resolvedResultEntries()[0]).toMatchObject({
      shortCode: null,
      resolvedResult: null,
      resolvedResultLabel: null,
      promptChoices: [],
      resultPrompts: [],
      resolveResultError: null
    });
    expect(store.canContinue()).toBe(false);
  });

  describe('loadResultDefinitions', () => {
    it('should call the service with the given hearing date and store the result definitions returned', done => {
      const resultDefinitions = [buildResultDefinition('TEXT', 'Text')];
      bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
        of({ resultDefinitions })
      );

      store.loadResultDefinitions('2028-10-10').subscribe(() => {
        expect(
          bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions
        ).toHaveBeenCalledWith('2028-10-10');
        expect(store.resultDefinitions()).toEqual(resultDefinitions);
        expect(store.hasResultDefinitions('2028-10-10')).toBe(true);
        done();
      });
    });

    it('should not report result definitions as present for a different hearing date', done => {
      bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
        of({ resultDefinitions: [buildResultDefinition('TEXT', 'Text')] })
      );

      store.loadResultDefinitions('2028-10-10').subscribe(() => {
        expect(store.hasResultDefinitions('2028-10-10')).toBe(true);
        expect(store.hasResultDefinitions('2028-11-11')).toBe(false);
        done();
      });
    });
  });

  describe('resultDefinitionOptions', () => {
    it('should map resultDefinitions to select options keyed by shortCode', done => {
      bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
        of({
          resultDefinitions: [
            buildResultDefinition('TEXT', 'Text'),
            buildResultDefinition('WDN', 'Enforcement warrant withdrawn')
          ]
        })
      );

      store.loadResultDefinitions('2028-10-10').subscribe(() => {
        expect(store.resultDefinitionOptions()).toEqual([
          { value: 'TEXT', label: 'Text' },
          { value: 'WDN', label: 'Enforcement warrant withdrawn' }
        ]);
        done();
      });
    });
  });

  describe('resultDefinitionLabelsByShortCode', () => {
    it('should map resultDefinitions to a shortCode/label lookup', done => {
      bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
        of({ resultDefinitions: [buildResultDefinition('ACNOTE', 'Account note')] })
      );

      store.loadResultDefinitions('2028-10-10').subscribe(() => {
        expect(store.resultDefinitionLabelsByShortCode()).toEqual({ ACNOTE: 'Account note' });
        done();
      });
    });
  });

  describe('resultDefinitionCategoriesByShortCode', () => {
    it('should map resultDefinitions to a shortCode/category lookup', done => {
      bulkResultEnforcementService.getBulkResultEnforcemenrtResultDefinitions.mockReturnValue(
        of({
          resultDefinitions: [
            buildResultDefinition('ACNOTE', 'Account note', 'A'),
            buildResultDefinition('WDN', 'Enforcement warrant withdrawn', 'I')
          ]
        })
      );

      store.loadResultDefinitions('2028-10-10').subscribe(() => {
        expect(store.resultDefinitionCategoriesByShortCode()).toEqual({
          ACNOTE: 'A',
          WDN: 'I'
        });
        done();
      });
    });
  });

  describe('selectResult', () => {
    it('should call the parser service with the selected shortCode and store the resolved result against that entry', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );

      store.selectResult(id, 'TEXT', '2024-08-13');

      expect(notepadParserService.fetchParsedResultDefinition).toHaveBeenCalledWith(
        expect.objectContaining({ shortCode: 'TEXT' }),
        'MAGISTRATES'
      );
      const [entry] = store.resolvedResultEntries();
      expect(entry.id).toBe(id);
      expect(entry.shortCode).toBe('TEXT');
      expect(entry.resolvedResultLabel).toBe('Text');
    });

    it('should resolve the result and its mandatory children against the hearing date, not today', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(of(buildResolvedResult('nhmc', "Next hearing in magistrates' court")));

      store.selectResult(id, 'AECB', '2019-05-01');

      expect(notepadParserService.fetchParsedResultDefinition).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ orderedDate: '2019-05-01' }),
        'MAGISTRATES'
      );
      expect(notepadParserService.fetchParsedResultDefinition).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ orderedDate: '2019-05-01' }),
        'MAGISTRATES'
      );
    });

    it('should have no resolved label when the parser service cannot match the shortCode to a result definition', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildUnresolvedResult('UNKNOWN'))
      );

      store.selectResult(id, 'UNKNOWN', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.resolvedResult).toEqual(buildUnresolvedResult('UNKNOWN'));
      expect(entry.resolvedResultLabel).toBeNull();
    });

    it('should store the error message when the parser service fails', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        throwError(() => new Error('parse failed'))
      );

      store.selectResult(id, 'TEXT', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.resolveResultError).toBe('parse failed');
      expect(entry.resolvedResult).toBeNull();
    });

    it('should reset the previous resolved result and error as soon as the same entry selects a new result', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValueOnce(
        throwError(() => new Error('parse failed'))
      );
      store.selectResult(id, 'TEXT', '2024-08-13');
      expect(store.resolvedResultEntries()[0].resolveResultError).toBe('parse failed');

      notepadParserService.fetchParsedResultDefinition.mockReturnValueOnce(
        of(buildResolvedResult('WDN', 'Enforcement warrant withdrawn'))
      );
      store.selectResult(id, 'WDN', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.resolveResultError).toBeNull();
      expect(entry.resolvedResultLabel).toBe('Enforcement warrant withdrawn');
    });

    it('should only resolve the targeted entry, leaving other entries untouched', () => {
      const firstId = store.selectedResults()[0].id;
      store.addResult();
      const secondId = store.selectedResults()[1].id;

      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );
      store.selectResult(firstId, 'TEXT', '2024-08-13');

      const entries = store.resolvedResultEntries();
      expect(entries.find(entry => entry.id === firstId)?.resolvedResultLabel).toBe('Text');
      expect(entries.find(entry => entry.id === secondId)?.shortCode).toBeNull();
    });

    it('should ignore a stale response for an entry that has since selected a different result', () => {
      const id = store.selectedResults()[0].id;
      let resolveFirstRequest: (result: ResolvedParsedResult) => void = () => {};
      notepadParserService.fetchParsedResultDefinition.mockReturnValueOnce(
        new Observable(subscriber => {
          resolveFirstRequest = result => {
            subscriber.next(result);
            subscriber.complete();
          };
        })
      );

      store.selectResult(id, 'TEXT', '2024-08-13');

      notepadParserService.fetchParsedResultDefinition.mockReturnValueOnce(
        of(buildResolvedResult('WDN', 'Enforcement warrant withdrawn'))
      );
      store.selectResult(id, 'WDN', '2024-08-13');

      resolveFirstRequest(buildResolvedResult('TEXT', 'Text'));

      const [entry] = store.resolvedResultEntries();
      expect(entry.shortCode).toBe('WDN');
      expect(entry.resolvedResultLabel).toBe('Enforcement warrant withdrawn');
    });

    it('should expose the promptChoices and resolved prompts from a resolved result', () => {
      const id = store.selectedResults()[0].id;
      const promptChoices = [buildPromptChoice('ref-1', 'Has previous convictions')];
      const resolvedResultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text', promptChoices, resolvedResultPrompts))
      );

      store.selectResult(id, 'TEXT', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.promptChoices).toEqual(promptChoices);
      expect(entry.resultPrompts).toEqual(resolvedResultPrompts);
    });
  });

  describe('mandatory child result definitions', () => {
    it('should resolve a single mandatory child and expose it as a flattened child entry', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(of(buildResolvedResult('nhmc', "Next hearing in magistrates' court")));

      store.selectResult(id, 'AECB', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.children).toEqual([
        expect.objectContaining({
          shortCode: 'nhmc',
          label: "Next hearing in magistrates' court",
          path: ['nhmc'],
          resolvedResultLabel: "Next hearing in magistrates' court"
        })
      ]);
    });

    it('should resolve a nested mandatory grandchild with the correct path', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'nhmc',
              "Next hearing in magistrates' court",
              [],
              [],
              [buildChildResultDefinition('grandchild', 'Grandchild result')]
            )
          )
        )
        .mockReturnValueOnce(of(buildResolvedResult('grandchild', 'Grandchild result')));

      store.selectResult(id, 'AECB', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.children.map(child => child.path)).toEqual([['nhmc'], ['nhmc', 'grandchild']]);
      expect(entry.children[1].label).toBe('Grandchild result');
    });

    it('should ignore child result definitions that are not mandatory', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValueOnce(
        of(
          buildResolvedResult(
            'AECB',
            'Adjournment (bulk enforcement case)',
            [],
            [],
            [
              buildChildResultDefinition('optional-child', 'Optional child', 'optional'),
              buildChildResultDefinition('oneof-child', 'OneOf child', 'oneOf')
            ]
          )
        )
      );

      store.selectResult(id, 'AECB', '2024-08-13');

      expect(store.resolvedResultEntries()[0].children).toEqual([]);
    });

    it('should isolate a failing child resolution to that child without affecting the parent', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(throwError(() => new Error('child parse failed')));

      store.selectResult(id, 'AECB', '2024-08-13');

      const [entry] = store.resolvedResultEntries();
      expect(entry.resolvedResultLabel).toBe('Adjournment (bulk enforcement case)');
      expect(entry.children).toEqual([
        expect.objectContaining({
          shortCode: 'nhmc',
          resolvedResult: null,
          resolveResultError: 'child parse failed'
        })
      ]);
    });
  });

  describe('addResult', () => {
    it('should append a new empty entry, keeping existing entries', () => {
      const firstId = store.selectedResults()[0].id;

      store.addResult();

      expect(store.selectedResults()).toHaveLength(2);
      expect(store.selectedResults()[0].id).toBe(firstId);
      expect(store.selectedResults()[1]).toMatchObject({ shortCode: null });
      expect(store.selectedResults()[1].id).not.toBe(firstId);
    });
  });

  describe('removeResult', () => {
    it('should remove just the targeted entry, keeping the others', () => {
      const firstId = store.selectedResults()[0].id;
      store.addResult();
      const secondId = store.selectedResults()[1].id;

      store.removeResult(firstId);

      expect(store.selectedResults()).toHaveLength(1);
      expect(store.selectedResults()[0].id).toBe(secondId);
    });

    it('should reset to a single empty entry when deleting the only result', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );
      store.selectResult(id, 'TEXT', '2024-08-13');

      store.removeResult(id);

      expect(store.selectedResults()).toHaveLength(1);
      expect(store.selectedResults()[0].id).not.toBe(id);
      expect(store.resolvedResultEntries()[0]).toMatchObject({
        shortCode: null,
        resolvedResult: null,
        resolveResultError: null
      });
      expect(store.canContinue()).toBe(false);
    });
  });

  describe('setResultPrompts', () => {
    it('should store the entered result prompts against the targeted entry', () => {
      const firstId = store.selectedResults()[0].id;
      store.addResult();
      const secondId = store.selectedResults()[1].id;
      const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

      store.setResultPrompts(firstId, resultPrompts);

      const entries = store.resolvedResultEntries();
      expect(entries.find(entry => entry.id === firstId)?.enteredResultPrompts).toEqual(
        resultPrompts
      );
      expect(entries.find(entry => entry.id === secondId)?.enteredResultPrompts).toEqual([]);
    });

    it('should prefill resultPrompts from the entered values, not the original parser suggestion', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );
      store.selectResult(id, 'TEXT', '2024-08-13');
      const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

      store.setResultPrompts(id, resultPrompts);

      expect(store.resolvedResultEntries()[0].resultPrompts).toEqual(resultPrompts);
    });

    it('should prefill a nested child resultPrompts from its entered values', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(of(buildResolvedResult('nhmc', "Next hearing in magistrates' court")));
      store.selectResult(id, 'AECB', '2024-08-13');
      const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

      store.setResultPrompts(id, resultPrompts, ['nhmc']);

      expect(store.resolvedResultEntries()[0].children[0].resultPrompts).toEqual(resultPrompts);
    });

    it('should clear the entered result prompts once a new result is selected for that entry', () => {
      const id = store.selectedResults()[0].id;
      store.setResultPrompts(id, [buildDraftResultPrompt('ref-1', 'Has previous convictions')]);

      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('WDN', 'Enforcement warrant withdrawn'))
      );
      store.selectResult(id, 'WDN', '2024-08-13');

      expect(store.resolvedResultEntries()[0].enteredResultPrompts).toEqual([]);
    });

    it('should store entered result prompts against a nested child when a path is given', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition
        .mockReturnValueOnce(
          of(
            buildResolvedResult(
              'AECB',
              'Adjournment (bulk enforcement case)',
              [],
              [],
              [buildChildResultDefinition('nhmc', "Next hearing in magistrates' court")]
            )
          )
        )
        .mockReturnValueOnce(of(buildResolvedResult('nhmc', "Next hearing in magistrates' court")));
      store.selectResult(id, 'AECB', '2024-08-13');
      const resultPrompts = [buildDraftResultPrompt('ref-1', 'Has previous convictions')];

      store.setResultPrompts(id, resultPrompts, ['nhmc']);

      const [entry] = store.resolvedResultEntries();
      expect(entry.enteredResultPrompts).toEqual([]);
      expect(entry.children[0].enteredResultPrompts).toEqual(resultPrompts);
    });
  });

  describe('resetSelectedResults', () => {
    it('should discard entered results and prompts, resetting to a single empty entry', () => {
      const id = store.selectedResults()[0].id;
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );
      store.selectResult(id, 'TEXT', '2024-08-13');
      store.setResultPrompts(id, [buildDraftResultPrompt('ref-1', 'Has previous convictions')]);
      store.addResult();

      store.resetSelectedResults();

      expect(store.resolvedResultEntries()).toHaveLength(1);
      expect(store.resolvedResultEntries()[0]).toMatchObject({
        shortCode: null,
        resolvedResult: null,
        resolvedResultLabel: null,
        enteredResultPrompts: [],
        resolveResultError: null
      });
      expect(store.canContinue()).toBe(false);
    });
  });

  describe('canContinue', () => {
    it('should be false while every entry is empty', () => {
      store.addResult();

      expect(store.canContinue()).toBe(false);
    });

    it('should be true once any entry has a selected result, even if others are empty', () => {
      const id = store.selectedResults()[0].id;
      store.addResult();
      notepadParserService.fetchParsedResultDefinition.mockReturnValue(
        of(buildResolvedResult('TEXT', 'Text'))
      );

      store.selectResult(id, 'TEXT', '2024-08-13');

      expect(store.canContinue()).toBe(true);
    });
  });
});
