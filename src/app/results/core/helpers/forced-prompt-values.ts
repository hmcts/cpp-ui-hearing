import { HearingDetail } from '../../../core';
import { CourtApplication } from '../../../core/model/court-application';
import {
  DraftResultPrompt,
  ForcedPromptValues,
  PromptChoice,
  TargetLike
} from '../../results.interfaces';
import { createDraftResultPromptsFromValueMap } from './result-prompt';

export const SUMMONS_APPROVED_RESULT_DEFINITION_ID = '0f44eeb9-2c81-430d-9a60-bbdaf8c4a093';
export const PERSONAL_SERVICE_PROMPT_REF = 'tHISSUMMONSISFORPERSONALSERVICE';
export const SERVED_BY_PROSECUTOR_PROMPT_REF = 'thisSummonsWillBeServedByAProsecutor';

const NO_FORCED_PROMPT_VALUES: ForcedPromptValues = {};
const EX_PARTE_FORCED_PROMPT_VALUES: ForcedPromptValues = {
  [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
};
const BULK_CIVIL_FORCED_PROMPT_VALUES: ForcedPromptValues = {
  [PERSONAL_SERVICE_PROMPT_REF]: false,
  [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
};

export const isBulkCivilApplication = (application?: CourtApplication): boolean =>
  application?.isGroupCaseApplication === true &&
  application.courtCivilApplication?.isCivil === true;

export const isExParteCivilApplication = (application?: CourtApplication): boolean =>
  application?.courtApplicationCases?.some(applicationCase =>
    applicationCase.offences?.some(offence => offence.civilOffence?.isExParte === true)
  ) ?? false;

// Summons service is decided by the prosecutor for ex-parte and bulk civil applications
export const getForcedPromptValuesForApplication = (
  application?: CourtApplication
): ForcedPromptValues => {
  if (isBulkCivilApplication(application)) {
    return BULK_CIVIL_FORCED_PROMPT_VALUES;
  }
  return isExParteCivilApplication(application)
    ? EX_PARTE_FORCED_PROMPT_VALUES
    : NO_FORCED_PROMPT_VALUES;
};

export const getForcedPromptValuesForResult = (
  resultDefinitionId: string,
  applicationForcedPromptValues: ForcedPromptValues = NO_FORCED_PROMPT_VALUES
): ForcedPromptValues =>
  resultDefinitionId === SUMMONS_APPROVED_RESULT_DEFINITION_ID
    ? applicationForcedPromptValues
    : NO_FORCED_PROMPT_VALUES;

export const getForcedPromptValuesForApplicationTarget = (
  hearing: HearingDetail | undefined,
  target: TargetLike
): ForcedPromptValues =>
  'offenceId' in target
    ? NO_FORCED_PROMPT_VALUES
    : getForcedPromptValuesForApplication(
        hearing?.courtApplications?.find(({ id }) => id === target.applicationId)
      );

export const createForcedDraftResultPrompts = (
  hearing: HearingDetail | undefined,
  target: TargetLike,
  resultDefinitionId: string,
  promptChoices: PromptChoice[]
): DraftResultPrompt[] =>
  createDraftResultPromptsFromValueMap(
    promptChoices,
    getForcedPromptValuesForResult(
      resultDefinitionId,
      getForcedPromptValuesForApplicationTarget(hearing, target)
    )
  );
