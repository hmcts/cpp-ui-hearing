import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { of } from 'rxjs';
import { BulkResultingActionContainer } from '../bulk-resulting-action.container';
import {
  BULK_RESULTING_FEATURE_KEY,
  bulkResultingFeatureReducer,
  BulkResultingEffects
} from '../../state';
import { BulkResultingService } from '../../services/bulk-resulting.service';
import { NotepadParserService } from '../../../results/core/services/notepad-parser.service';

describe('BulkResultingActionContainer (integration: dispatch -> effect -> service)', () => {
  let component: BulkResultingActionContainer;
  let fixture: ComponentFixture<BulkResultingActionContainer>;
  let notepadParserService: { fetchParsedResultDefinition: jest.Mock };

  beforeEach(waitForAsync(() => {
    notepadParserService = {
      fetchParsedResultDefinition: jest
        .fn()
        .mockReturnValue(of({ resultDefinitionId: '1', label: 'NBWT' }))
    };

    TestBed.configureTestingModule({
      imports: [BulkResultingActionContainer],
      providers: [
        provideStore(),
        provideState(BULK_RESULTING_FEATURE_KEY, bulkResultingFeatureReducer),
        provideEffects(BulkResultingEffects),
        { provide: BulkResultingService, useValue: { getHearings: jest.fn() } },
        { provide: NotepadParserService, useValue: notepadParserService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BulkResultingActionContainer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('calls NotepadParserService when the dropdown value changes', () => {
    component.onActionChange('NBWT');

    expect(notepadParserService.fetchParsedResultDefinition).toHaveBeenCalledWith({
      orderedDate: expect.any(String),
      shortCode: 'NBWT'
    });
  });
});
