import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { SchedulingService } from '@cpp/scheduling';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';
import { ResolvedParsedResult } from '../../../results/results.interfaces';
import { ResultsSubmittedContainer } from '../results-submitted.container';
import { BulkResultEnforcementStore } from '../../state';
import { BulkResultEnforcementService } from '../../services/bulk-result-enforcement.service';

function buildResolvedResult(shortCode: string, label: string): ResolvedParsedResult {
  return {
    orderedDate: '2026-12-14',
    originalText: shortCode,
    resultDefinitionId: `id-${shortCode}`,
    label,
    shortCode,
    resultLevel: 'C',
    excludedFromResults: false,
    promptChoices: [],
    conditionalMandatory: false,
    unresolvedParts: [],
    resolvedResultPrompts: []
  };
}

describe('ResultsSubmittedContainer', () => {
  let component: ResultsSubmittedContainer;
  let fixture: ComponentFixture<ResultsSubmittedContainer>;
  let navigate: jest.Mock;
  let fetchParsedResultDefinition: jest.Mock;

  const setup = () => {
    navigate = jest.fn().mockResolvedValue(true);
    fetchParsedResultDefinition = jest.fn();

    TestBed.configureTestingModule({
      imports: [ResultsSubmittedContainer],
      providers: [
        BulkResultEnforcementStore,
        {
          provide: BulkResultEnforcementService,
          useValue: {
            getConfig: jest.fn().mockReturnValue(of({ maxBatchSize: 100 })),
            getHearings: jest
              .fn()
              .mockReturnValue(of({ groups: [], totalPages: 0, totalMatched: 0, inFlightCount: 0 }))
          }
        },
        { provide: NotepadParserService, useValue: { fetchParsedResultDefinition } },
        { provide: ActivatedRoute, useValue: {} },
        { provide: Router, useValue: { navigate } },
        { provide: SchedulingService, useValue: { searchHearingSlots: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(ResultsSubmittedContainer);
    component = fixture.componentInstance;
  };

  it('should create', waitForAsync(() => {
    setup();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  }));

  it('should report the number of selected hearings from the store', waitForAsync(() => {
    setup();
    component['store'].setHearingsSelection(['hearing-1', 'hearing-2'], true, 100);
    fixture.detectChanges();

    expect(component.hearingsCount()).toBe(2);
  }));

  it('should name the resolved result when exactly one result is selected', waitForAsync(() => {
    setup();
    component['store'].setHearingsSelection(['hearing-1'], true, 100);
    const id = component['store'].selectedResults()[0].id;
    fetchParsedResultDefinition.mockReturnValue(
      of(buildResolvedResult('AECB', 'Adjournment (bulk enforcement case)'))
    );
    component['store'].selectResult(id, 'AECB', '2024-08-13');
    fixture.detectChanges();

    expect(component.summaryMessage()).toContain(
      "the result 'Adjournment (bulk enforcement case)'"
    );
    expect(component.summaryMessage()).toContain('for 1 case.');
  }));

  it('should use a generic summary when more than one result is selected', waitForAsync(() => {
    setup();
    component['store'].setHearingsSelection(['hearing-1', 'hearing-2'], true, 100);
    const firstId = component['store'].selectedResults()[0].id;
    component['store'].addResult();
    const secondId = component['store'].selectedResults()[1].id;
    fetchParsedResultDefinition
      .mockReturnValueOnce(of(buildResolvedResult('TEXT', 'Text')))
      .mockReturnValueOnce(of(buildResolvedResult('WDN', 'Enforcement warrant withdrawn')));
    component['store'].selectResult(firstId, 'TEXT', '2024-08-13');
    component['store'].selectResult(secondId, 'WDN', '2024-08-13');
    fixture.detectChanges();

    expect(component.summaryMessage()).toContain('the selected results');
    expect(component.summaryMessage()).toContain('for 2 cases.');
  }));

  it('should clear the selection, results and submission state and navigate back when onResultMoreCases is called', waitForAsync(() => {
    setup();
    component['store'].search({
      filterOptions: { courtSession: 'AM', pageNumber: 1, pageSize: 100 }
    });
    component['store'].setHearingsSelection(['hearing-1'], true, 100);
    const id = component['store'].selectedResults()[0].id;
    fetchParsedResultDefinition.mockReturnValue(of(buildResolvedResult('TEXT', 'Text')));
    component['store'].selectResult(id, 'TEXT', '2024-08-13');
    fixture.detectChanges();

    component.onResultMoreCases();

    expect(component['store'].hasSearched()).toBe(false);
    expect(component['store'].filterOptions()).toEqual({
      courtSession: 'ANY',
      pageNumber: 1,
      pageSize: 100
    });
    expect(component['store'].selectedHearingIds()).toEqual([]);
    expect(component['store'].resolvedResultEntries()).toHaveLength(1);
    expect(component['store'].resolvedResultEntries()[0].shortCode).toBeNull();
    expect(component['store'].submitError()).toBeNull();
    expect(component['store'].lastSubmission()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['..'], { relativeTo: expect.anything() });
  }));
});
