import { Action, createReducer, on } from '@ngrx/store';
import { DraftResult, PromptEntry, ResolvedDraftResultLine } from '../../results.interfaces';
import {
  ResultsValidationErrors,
  ResultsValidationResponse
} from '../../results-validation.interfaces';
import { DraftResultActions } from './draft-result.actions';
import { HearingSlotsBookingActions } from './hearing-slots-booking.actions';
import { ResultsValidationActions } from './results-validation.actions';
import { ShareResultsActions } from './share-results.actions';
import { ManageHearingPublicEventError } from '../../../manage-hearing-error-page/manage-hearing-error-page.interfaces';

export interface State {
  draftResultError: { error: string; action: Action } | null;
  draftResult?: DraftResult;
  draftResultSaving: boolean;
  manageHearingError: ManageHearingPublicEventError | null;
  reusableResults: PromptEntry[] | null;
  invalidResultLines: ResolvedDraftResultLine[] | null;
  resultsValidation: ResultsValidationResponse | null;
  shareResultsValidationFailure: ResultsValidationErrors | null;
  bookingsToReplace: string[];
  hasHearingSlotsBookingError: boolean;
  sessionBookedNotification: boolean;
}

export const initialState: State = {
  draftResultError: null,
  manageHearingError: null,
  draftResultSaving: false,
  reusableResults: null,
  invalidResultLines: null,
  resultsValidation: null,
  shareResultsValidationFailure: null,
  bookingsToReplace: [],
  hasHearingSlotsBookingError: false,
  sessionBookedNotification: false
};

export const results = createReducer(
  initialState,
  on(HearingSlotsBookingActions.bookHearingSlots, state => ({
    ...state,
    hasHearingSlotsBookingError: false,
    sessionBookedNotification: false
  })),
  on(HearingSlotsBookingActions.bookHearingSlotsSuccess, state => ({
    ...state,
    sessionBookedNotification: true
  })),
  on(HearingSlotsBookingActions.setHearingSlotsBookingError, state => ({
    ...state,
    hasHearingSlotsBookingError: true
  })),
  on(HearingSlotsBookingActions.removeHearingSlotsBookingError, state => ({
    ...state,
    hasHearingSlotsBookingError: false
  })),
  on(HearingSlotsBookingActions.resetSessionBookedNotification, state => ({
    ...state,
    sessionBookedNotification: false
  })),
  on(DraftResultActions.saveDraftResult, (state, { draftResult }) => ({
    ...state,
    draftResult: {
      ...draftResult,
      version: draftResult.version ? draftResult.version + 1 : 1
    },
    draftResultError: null as State['draftResultError'],
    invalidResultLines: null as State['invalidResultLines'],
    draftResultSaving: true
  })),
  on(DraftResultActions.saveDraftResultSuccess, state => ({
    ...state,
    draftResultSaving: false
  })),
  on(DraftResultActions.setDraftResult, (state, { draftResult }) => ({
    ...state,
    draftResult
  })),
  on(DraftResultActions.setDraftResultError, (state, { action, error }) => ({
    ...state,
    draftResultError: { action, error },
    draftResultSaving: false
  })),
  on(DraftResultActions.setManageHearingError, (state, { manageHearingError }) => ({
    ...state,
    draftResult: {
      ...state.draftResult,
      version: state.draftResult.version ? state.draftResult.version - 1 : 0
    },
    manageHearingError,
    draftResultSaving: false
  })),
  on(DraftResultActions.removeManageHearingError, state => ({
    ...state,
    manageHearingError: null as State['manageHearingError']
  })),
  on(ShareResultsActions.shareDraftResult, state => ({
    ...state,
    manageHearingError: null as State['manageHearingError'],
    shareResultsValidationFailure: null as State['shareResultsValidationFailure'],
    bookingsToReplace: [] as State['bookingsToReplace']
  })),
  on(
    ShareResultsActions.shareDraftResultValidationFailed,
    (state, { validationErrors, bookingsToReplace }) => ({
      ...state,
      shareResultsValidationFailure: validationErrors,
      bookingsToReplace,
      draftResultSaving: false
    })
  ),
  on(DraftResultActions.setDraftResultLineErrors, (state, { invalidResultLines }) => ({
    ...state,
    invalidResultLines,
    draftResultSaving: false
  })),
  on(DraftResultActions.clearDraftResultLineErrors, state => ({
    ...state,
    invalidResultLines: null as State['invalidResultLines'],
    draftResultSaving: false
  })),
  on(DraftResultActions.setReusableInfoSuccess, (state, { reusableResults }) => ({
    ...state,
    reusableResults
  })),
  on(ResultsValidationActions.validateResultsSuccess, (state, { response }) => ({
    ...state,
    resultsValidation: response
  })),
  on(ResultsValidationActions.clearValidationResults, state => ({
    ...state,
    resultsValidation: null as State['resultsValidation']
  }))
);
