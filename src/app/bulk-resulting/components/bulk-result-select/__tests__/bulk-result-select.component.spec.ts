import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  BULK_RESULT_SELECT_MESSAGES,
  BulkResultSelectComponent
} from '../bulk-result-select.component';
import { BulkResultDefinition, BulkResultDefinitionsStatus } from '../../../model';

describe('BulkResultSelectComponent', () => {
  let fixture: ComponentFixture<BulkResultSelectComponent>;
  let component: BulkResultSelectComponent;

  const definitions: BulkResultDefinition[] = [
    { id: '1', shortCode: 'NBWT', label: 'Warrant not backed for bail' },
    { id: '2', shortCode: 'TEXT', label: 'Text' }
  ];

  const render = (status: BulkResultDefinitionsStatus, resultDefinitions = definitions) => {
    TestBed.configureTestingModule({ imports: [BulkResultSelectComponent] });
    fixture = TestBed.createComponent(BulkResultSelectComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('resultDefinitions', resultDefinitions);
    fixture.componentRef.setInput('status', status);
    fixture.detectChanges();
  };

  const text = () => fixture.nativeElement.textContent as string;

  it('should show the Select result type-ahead once the results are loaded', () => {
    render('loaded');

    expect(fixture.debugElement.query(By.css('[data-test-id="bulkResultSelect"]'))).toBeTruthy();
    expect(text()).toContain('Select result');
  });

  it('should filter the suggestions on the text typed', () => {
    render('loaded');

    component.onInputText('bail');
    expect(component.suggestions).toEqual([definitions[0]]);

    component.onInputText('');
    expect(component.suggestions).toEqual(definitions);
  });

  it('should emit the result chosen', () => {
    render('loaded');
    const chosen: BulkResultDefinition[] = [];
    component.resultSelected.subscribe(definition => chosen.push(definition));

    component.onSelect(null);
    component.onSelect(definitions[1]);

    expect(chosen).toEqual([definitions[1]]);
  });

  it.each([
    ['loading', BULK_RESULT_SELECT_MESSAGES.LOADING, 'status'],
    ['idle', BULK_RESULT_SELECT_MESSAGES.LOADING, 'status'],
    ['failed', BULK_RESULT_SELECT_MESSAGES.FAILED, 'alert']
  ] as const)('should say so when the results are %s', (status, message, role) => {
    render(status);

    expect(text()).toContain(message);
    expect(
      fixture.debugElement.query(By.css(`[role="${role}"]`)).nativeElement.textContent
    ).toContain(message);
    expect(fixture.debugElement.query(By.css('[data-test-id="bulkResultSelect"]'))).toBeNull();
  });

  it('should say so when no result can be applied on the hearing date', () => {
    render('loaded', []);

    expect(text()).toContain(BULK_RESULT_SELECT_MESSAGES.NONE);
  });
});
