import { createSelector } from '@ngrx/store';
import { HearingDayCustodialEstablishment } from '../model';
import { AppState } from '../reducers';
import { getSelectedHearingDate } from './hearing';

/** Establishment names for one hearing day, keyed by the person id the BE sends. */
export type CustodialEstablishmentsForDay = Readonly<Record<string, string>>;

// One empty map, so a day with nothing recorded doesn't re-render the screen.
const NO_CUSTODIAL_ESTABLISHMENTS: CustodialEstablishmentsForDay = Object.freeze({});

export const getHearingDayCustodialEstablishments = (
  state: AppState
): HearingDayCustodialEstablishment[] | undefined =>
  state.hearings.current?.hearingDayCustodialEstablishments;

export const getCustodialEstablishmentsForSelectedDay = createSelector(
  getHearingDayCustodialEstablishments,
  getSelectedHearingDate,
  (rows, hearingDate): CustodialEstablishmentsForDay => {
    const forDay = (rows ?? []).filter(row => row.hearingDate === hearingDate);
    return forDay.length
      ? forDay.reduce<Record<string, string>>((byPersonId, { personId, establishment }) => {
          byPersonId[personId] = establishment;
          return byPersonId;
        }, {})
      : NO_CUSTODIAL_ESTABLISHMENTS;
  }
);
