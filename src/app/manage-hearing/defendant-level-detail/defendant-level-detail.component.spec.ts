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

  describe('#custodialEstablishment', () => {
    const withEstablishment = (name?: string) => ({
      ...extractApplicantRespondentOrAppellantFromCourtApplication[0],
      personDefendant: {
        ...extractApplicantRespondentOrAppellantFromCourtApplication[0].personDefendant,
        custodialEstablishment: name ? { id: 'ce-1', name, custody: 'Prison' } : undefined
      }
    });

    it("should return the defendant's custodial establishment when none is recorded for the day", () => {
      component.defendant = withEstablishment('HMP Brixton');

      expect(component.custodialEstablishment).toBe('HMP Brixton');
    });

    it('should return the custodial establishment recorded for the selected day', () => {
      component.defendant = withEstablishment('HMP Brixton');
      fixture.componentRef.setInput('hearingDayCustodialEstablishment', 'HMP Pentonville');

      expect(component.custodialEstablishment).toBe('HMP Pentonville');
    });

    it('should return nothing when there is no custodial establishment', () => {
      component.defendant = withEstablishment();

      expect(component.custodialEstablishment).toBeUndefined();
    });
  });
});
