import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { DefendantLevelDetailComponent } from './defendant-level-detail.component';
import { provideTranslateService } from '@ngx-translate/core';
import { AppConfigService } from 'src/app/config';
import {
  extractApplicantRespondentOrAppellantFromCourtApplication,
  hearingCourtApplication
} from '../mock/application-defendant';

describe('DefendantLevelDetailComponent', () => {
  let component: DefendantLevelDetailComponent;
  let fixture: ComponentFixture<DefendantLevelDetailComponent>;
  let getBaseUrl: any;
  getBaseUrl = jest.fn();

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [DefendantLevelDetailComponent],
      providers: [
        provideTranslateService(),
        { provide: AppConfigService, useValue: { getBaseUrl } }
      ],
      teardown: { destroyAfterEach: false }
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DefendantLevelDetailComponent);
    component = fixture.componentInstance;
    component.defendant = extractApplicantRespondentOrAppellantFromCourtApplication[0];
    component.hearing = hearingCourtApplication;
    component.caseStatus = 'INACTIVE';
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('custody establishment', () => {
    const custodyEstablishment = (): string =>
      fixture.nativeElement
        .querySelector('[data-role="custodyEstablishment"] .custody-establishment')
        .textContent.trim();

    const withEstablishment = (name?: string) => ({
      ...extractApplicantRespondentOrAppellantFromCourtApplication[0],
      personDefendant: {
        ...extractApplicantRespondentOrAppellantFromCourtApplication[0].personDefendant,
        custodialEstablishment: name ? { id: 'ce-1', name, custody: 'Prison' } : undefined
      }
    });

    it("should show the defendant's custodial establishment when none is recorded for the day", () => {
      component.defendant = withEstablishment('HMP Brixton');
      fixture.detectChanges();

      expect(component.getCustodialEstablishment()).toBe('HMP Brixton');
      expect(custodyEstablishment()).toBe('HMP Brixton');
    });

    it('should show the custodial establishment recorded for the selected day', () => {
      component.defendant = withEstablishment('HMP Brixton');
      fixture.componentRef.setInput('hearingDayCustodialEstablishment', 'HMP Pentonville');
      fixture.detectChanges();

      expect(component.getCustodialEstablishment()).toBe('HMP Pentonville');
      expect(custodyEstablishment()).toBe('HMP Pentonville');
    });

    it('should show "None selected" when there is no custodial establishment', () => {
      component.defendant = withEstablishment();
      fixture.detectChanges();

      expect(component.getCustodialEstablishment()).toBeUndefined();
      expect(custodyEstablishment()).toBe('MANAGE_HEARING.NONE_SELECTED');
    });
  });
});
