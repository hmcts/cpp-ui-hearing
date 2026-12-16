import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { AttendanceTypeEnum } from '../../core';
import { BatchSubmitted } from '../model';

export interface BulkResultEnforcementSubmissionState {
  attendanceType: AttendanceTypeEnum;
  submitting: boolean;
  submitError: string | null;
  lastSubmission: BatchSubmitted | null;
}

export const initialBulkResultEnforcementSubmissionState: BulkResultEnforcementSubmissionState = {
  // 'Not present' is the expected default for bulk enforcement results, since
  // the defendant is almost never present for this kind of hearing.
  attendanceType: AttendanceTypeEnum.NOT_PRESENT,
  submitting: false,
  submitError: null,
  lastSubmission: null
};

export const withBulkResultEnforcementSubmission = () =>
  signalStoreFeature(
    withState(initialBulkResultEnforcementSubmissionState),
    withMethods(store => ({
      setAttendanceType: (attendanceType: AttendanceTypeEnum): void =>
        patchState(store, () => ({ attendanceType })),
      resetSubmission: (): void =>
        patchState(
          store,
          (): Partial<BulkResultEnforcementSubmissionState> => ({
            submitError: null,
            lastSubmission: null
          })
        )
    }))
  );
