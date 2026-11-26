import { inject, Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { tapResponse } from '@ngrx/operators';
import { Observable, of } from 'rxjs';
import { distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { GroupCaseService, ResultingIntent } from '../../core';

export interface ResultingIntentState {
  resultingIntent: ResultingIntent | null;
}

export const initialResultingIntentState: ResultingIntentState = {
  resultingIntent: null
};

/**
 * Resulting intent of the bulk (group) case selected in the hearing list. It is a decoration of
 * the defendant panel: an unknown group or a failed call shows no intent and no error.
 */
@Injectable()
export class ResultingIntentComponentStore extends ComponentStore<ResultingIntentState> {
  private readonly groupCaseService = inject(GroupCaseService);

  readonly resultingIntent = this.selectSignal(state => state.resultingIntent);

  private readonly setResultingIntent = this.updater(
    (state, resultingIntent: ResultingIntent | null) => ({ ...state, resultingIntent })
  );

  constructor() {
    super(initialResultingIntentState);
  }

  readonly selectGroup = this.effect((groupId$: Observable<string | null>) =>
    groupId$.pipe(
      distinctUntilChanged(),
      tap(() => this.setResultingIntent(null)),
      switchMap(groupId =>
        groupId
          ? this.groupCaseService.getResultingIntents([groupId]).pipe(
              tapResponse(
                ({ groupCases }) =>
                  this.setResultingIntent(
                    groupCases?.find(groupCase => groupCase.groupId === groupId)?.resultingIntent ??
                      null
                  ),
                error => console.warn('Could not load the resulting intent of the bulk case', error)
              )
            )
          : of(null)
      )
    )
  );
}
