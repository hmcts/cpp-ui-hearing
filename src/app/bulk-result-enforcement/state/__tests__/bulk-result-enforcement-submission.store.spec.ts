import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { AttendanceTypeEnum } from '../../../core';
import { withBulkResultEnforcementSubmission } from '../bulk-result-enforcement-submission.store';

describe('withBulkResultEnforcementSubmission', () => {
  const StoreClass = signalStore(withBulkResultEnforcementSubmission());
  type SubmissionTestStore = InstanceType<typeof StoreClass>;
  let store: SubmissionTestStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [StoreClass],
      teardown: { destroyAfterEach: false }
    });

    store = TestBed.inject(StoreClass);
  });

  it('should default the attendance type to Not present, with no submission in flight', () => {
    expect(store.attendanceType()).toBe(AttendanceTypeEnum.NOT_PRESENT);
    expect(store.submitting()).toBe(false);
    expect(store.submitError()).toBeNull();
    expect(store.lastSubmission()).toBeNull();
  });

  it('should track the selected attendance type', () => {
    store.setAttendanceType(AttendanceTypeEnum.IN_PERSON);

    expect(store.attendanceType()).toBe(AttendanceTypeEnum.IN_PERSON);
  });

  it('should clear the submit error and last submission when resetSubmission is called', () => {
    store.setAttendanceType(AttendanceTypeEnum.BY_VIDEO);

    store.resetSubmission();

    expect(store.submitError()).toBeNull();
    expect(store.lastSubmission()).toBeNull();
    // Resetting the submission outcome shouldn't touch the chosen attendance type.
    expect(store.attendanceType()).toBe(AttendanceTypeEnum.BY_VIDEO);
  });
});
