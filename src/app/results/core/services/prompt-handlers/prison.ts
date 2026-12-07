import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { HearingService } from '../../../../core';
import { PromptChoice } from '../../../results.interfaces';
import {
  getCustodialEstablishmentForTarget,
  getPrisonPromptChoice,
  getPrisonValuesForCustodialEstablishment
} from '../../helpers';
import {
  BLANK_PROMPT_VALUE,
  CreateResultPromptsForOffenceOptions,
  PromptHandler
} from '../reusable-info.service';

// the establishment from Edit Case, else the session's prison; blank if the hearing can't be read
@Injectable({ providedIn: 'root' })
export class PrisonPromptHandler implements PromptHandler {
  readonly prefill = true;

  constructor(private hearingService: HearingService) {}

  isEqual(promptChoice: PromptChoice): boolean {
    return !!getPrisonPromptChoice([promptChoice]);
  }

  getValue(
    options: Omit<CreateResultPromptsForOffenceOptions, 'promptChoices'>,
    promptChoice: PromptChoice
  ): Observable<unknown> {
    // a custodial result is never entered against an application
    if (!options.offenceId || !options.masterDefendantId) {
      return of(undefined);
    }
    return this.hearingService.getLatestHearing(options.hearingId).pipe(
      map(hearing => {
        if (!hearing) {
          return BLANK_PROMPT_VALUE;
        }
        const establishment = getCustodialEstablishmentForTarget(hearing, options);

        return establishment
          ? getPrisonValuesForCustodialEstablishment(
              getPrisonPromptChoice([promptChoice]),
              establishment
            ) ?? BLANK_PROMPT_VALUE
          : undefined;
      })
    );
  }
}
