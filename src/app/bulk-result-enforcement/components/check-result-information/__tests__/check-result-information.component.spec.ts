import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CheckResultInformationComponent } from '../check-result-information.component';

describe('CheckResultInformationComponent', () => {
  let fixture: ComponentFixture<CheckResultInformationComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CheckResultInformationComponent],
      teardown: { destroyAfterEach: false }
    }).compileComponents();

    fixture = TestBed.createComponent(CheckResultInformationComponent);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });
});
