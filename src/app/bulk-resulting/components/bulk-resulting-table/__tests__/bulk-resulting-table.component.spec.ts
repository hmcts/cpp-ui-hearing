import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { BulkResultingTableComponent } from '../bulk-resulting-table.component';
import { BulkResultingHearing } from '../../../model';
import { groupHearingsIntoSections } from '../../../utils/bulk-resulting.helper';

const hearing = (overrides: Partial<BulkResultingHearing>): BulkResultingHearing => ({
  id: 'h1',
  hearingDate: '2024-08-13',
  courtRoomId: 'room-1',
  courtRoomName: 'Courtroom 1',
  failedToShare: false,
  defendantName: 'Alan TESTENFONE',
  isOrganisation: false,
  dateOfBirth: '1975-03-14',
  accountNumber: '0100100001C',
  urn: 'ENF30110001',
  offences: ['Referral by fines officer to court'],
  cases: [],
  ...overrides
});

describe('BulkResultingTableComponent', () => {
  let fixture: ComponentFixture<BulkResultingTableComponent>;

  const render = (hearings: BulkResultingHearing[]) => {
    TestBed.configureTestingModule({
      imports: [BulkResultingTableComponent],
      providers: [provideRouter([])],
      teardown: { destroyAfterEach: false }
    });
    fixture = TestBed.createComponent(BulkResultingTableComponent);
    fixture.componentInstance.sections = groupHearingsIntoSections(hearings);
    fixture.detectChanges();
  };

  const texts = (selector: string): string[] =>
    fixture.debugElement
      .queryAll(By.css(selector))
      .map(element => element.nativeElement.textContent.trim());

  const rowCells = (rowIndex: number): string[] =>
    fixture.debugElement
      .queryAll(By.css('[data-test-id="bulkResultingHearingRow"]'))
      [rowIndex].queryAll(By.css('td'))
      .slice(1)
      .map(cell => cell.nativeElement.textContent.trim());

  it('should show the columns from the story', () => {
    render([hearing({})]);

    expect(texts('thead th').slice(1)).toEqual([
      'Business type',
      'Defendant name',
      'Date of birth',
      'Account number',
      'URN',
      'Offence'
    ]);
  });

  it('should show "-" for a missing business type and the hearing type is not shown', () => {
    render([hearing({ hearingType: 'First hearing' })]);

    expect(rowCells(0)[0]).toBe('-');
    expect(fixture.nativeElement.textContent).not.toContain('First hearing');
  });

  it('should show the business type when there is one', () => {
    render([hearing({ businessType: 'ENF' })]);

    expect(rowCells(0)[0]).toBe('ENF');
  });

  it('should show the row values and "-" for the date of birth of an organisation', () => {
    render([
      hearing({}),
      hearing({
        id: 'h2',
        defendantName: 'ACME Ltd',
        isOrganisation: true,
        dateOfBirth: undefined
      })
    ]);

    expect(rowCells(0)).toEqual([
      '-',
      'Alan TESTENFONE',
      '14 March 1975',
      '0100100001C',
      'ENF30110001',
      'Referral by fines officer to court'
    ]);
    expect(rowCells(1)[1]).toBe('ACME Ltd');
    expect(rowCells(1)[2]).toBe('-');
  });

  it('should head the failed group "date: Failed to share" and the others "date: courtroom", in server order', () => {
    render([
      hearing({
        id: 'f1',
        courtRoomId: 'room-2',
        courtRoomName: 'Courtroom 2',
        failedToShare: true
      }),
      hearing({ id: 'f2', failedToShare: true }),
      hearing({ id: 'a', courtRoomId: 'room-2', courtRoomName: 'Courtroom 2' }),
      hearing({ id: 'b' })
    ]);

    expect(texts('[data-test-id="section-header"]')).toEqual([
      '13/08/2024: Failed to share',
      '13/08/2024: Courtroom 2',
      '13/08/2024: Courtroom 1'
    ]);
  });

  it('should show the "Failed to share" tag and a "Result individually" link to Manage hearings on failed rows only', () => {
    render([hearing({ id: 'failed-hearing', failedToShare: true }), hearing({ id: 'other' })]);

    expect(texts('[data-test-id="failedToShareTag"]')).toEqual(['Failed to share']);
    const links = fixture.debugElement.queryAll(By.css('[data-test-id="resultIndividuallyLink"]'));
    expect(links).toHaveLength(1);
    expect(links[0].nativeElement.textContent.trim()).toBe('Result individually');
    expect(links[0].nativeElement.getAttribute('href')).toBe('/manage/failed-hearing');
  });
});
