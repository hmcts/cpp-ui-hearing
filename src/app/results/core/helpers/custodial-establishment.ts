import { sortBy } from 'lodash-es';
import { CustodyEstablishment, Defendant, getCPPDate, HearingDetail } from '../../../core';
import {
  CopyDraftResultsTarget,
  DraftResult,
  DraftResultPrompt,
  NameAddressPromptChoice,
  PromptChoice
} from '../../results.interfaces';
import { isNameAddressPromptChoice, validateNameAddressValue } from '../prompt-choices/nameaddress';
import { getResultById } from './draft-result';
import { isExtendedResolvedDraftResultLine } from './result-line';
import { createDraftResultPromptsFromValueMap } from './result-prompt';

export const PRISON_PROMPT_REF = 'prison';

export interface CustodialEstablishmentTarget {
  applicationId?: string;
  offenceId?: string;
  caseId?: string;
  defendantId?: string;
  masterDefendantId?: string;
}

const normalise = (value: string): string => (value || '').trim().toLowerCase();

const normalisePrisonAlias = (value: string): string =>
  normalise(value)
    .replace(/\s*\/\s*/g, ' ')
    .replace(/\s+/g, ' ');

export const getPrisonPromptChoice = (
  promptChoices: PromptChoice[] = []
): NameAddressPromptChoice | undefined =>
  promptChoices.find(
    (promptChoice): promptChoice is NameAddressPromptChoice =>
      promptChoice.promptRef === PRISON_PROMPT_REF && isNameAddressPromptChoice(promptChoice)
  );

// a dated establishment is more recent than an undated one
const isMoreRecent = (
  establishment: CustodyEstablishment,
  latest: CustodyEstablishment
): boolean => {
  const cppDateUtil = getCPPDate();

  return (
    cppDateUtil.isDateValid(establishment.lastUpdated) &&
    (!cppDateUtil.isDateValid(latest.lastUpdated) ||
      cppDateUtil.isAfter(establishment.lastUpdated, latest.lastUpdated))
  );
};

// the defendant's most recently updated establishment in this hearing; the own case wins a tie
export const getCustodialEstablishmentForTarget = (
  hearing: Pick<HearingDetail, 'prosecutionCases' | 'courtApplications'> | undefined,
  target: CustodialEstablishmentTarget
): CustodyEstablishment | undefined => {
  if (!hearing || !target?.masterDefendantId) {
    return undefined;
  }
  const sameMasterDefendant: Defendant[] = (hearing.prosecutionCases || [])
    .reduce((all: Defendant[], prosecutionCase) => all.concat(prosecutionCase.defendants || []), [])
    .filter(defendant => defendant.masterDefendantId === target.masterDefendantId);
  const own = sameMasterDefendant.find(
    defendant =>
      defendant.id === target.defendantId &&
      (!target.caseId ||
        !defendant.prosecutionCaseId ||
        defendant.prosecutionCaseId === target.caseId)
  );
  // only the cloned offence's own application: the hearing can include others, e.g. a parent
  const applicationSubject =
    target.offenceId && target.applicationId
      ? hearing.courtApplications?.find(application => application.id === target.applicationId)
          ?.subject?.masterDefendant
      : undefined;

  const establishmentsByPrecedence = [
    ...(own ? [own] : []),
    ...sameMasterDefendant.filter(defendant => defendant !== own),
    ...(applicationSubject?.masterDefendantId === target.masterDefendantId
      ? [applicationSubject]
      : [])
  ]
    .map(defendant => defendant.personDefendant?.custodialEstablishment)
    .filter(establishment => !!establishment?.name?.trim());

  return establishmentsByPrecedence.reduce<CustodyEstablishment | undefined>(
    (latest, establishment) =>
      !latest || isMoreRecent(establishment, latest) ? establishment : latest,
    undefined
  );
};

// only a single, complete match in the prison list; otherwise the prison is selected manually
export const getPrisonValuesForCustodialEstablishment = (
  promptChoice: NameAddressPromptChoice,
  establishment: CustodyEstablishment
): Record<string, string> | undefined => {
  const entries = promptChoice.nameAddressList || [];
  const exactMatches = entries.filter(
    item => normalise(item.label) === normalise(establishment.name)
  );
  const matches = exactMatches.length
    ? exactMatches
    : entries.filter(
        item => normalisePrisonAlias(item.label) === normalisePrisonAlias(establishment.name)
      );

  if (matches.length !== 1) {
    return undefined;
  }

  const [listItem] = matches;
  const values = (promptChoice.children || []).reduce<Record<string, string>>((parts, child) => {
    const value =
      child.partName === 'OrganisationName'
        ? listItem.label
        : listItem.addressParts?.[child.partName];

    return value ? { ...parts, [child.promptRef]: value } : parts;
  }, {});

  return validateNameAddressValue(promptChoice, values) ? undefined : values;
};

export const createPrisonResultPromptForCustodialEstablishment = (
  promptChoice: NameAddressPromptChoice,
  establishment: CustodyEstablishment
): DraftResultPrompt | undefined => {
  const values = getPrisonValuesForCustodialEstablishment(promptChoice, establishment);

  return values ? createDraftResultPromptsFromValueMap([promptChoice], values)[0] : undefined;
};

export const applyCustodialEstablishmentToResultPrompts = (
  promptChoices: PromptChoice[],
  resultPrompts: DraftResultPrompt[],
  establishment: CustodyEstablishment | undefined
): DraftResultPrompt[] => {
  const prisonPromptChoice = getPrisonPromptChoice(promptChoices);

  if (!prisonPromptChoice || !establishment?.name?.trim()) {
    return resultPrompts;
  }

  const prisonPrompt = createPrisonResultPromptForCustodialEstablishment(
    prisonPromptChoice,
    establishment
  );

  return sortBy(
    [
      ...resultPrompts.filter(prompt => prompt.promptRef !== PRISON_PROMPT_REF),
      ...(prisonPrompt ? [prisonPrompt] : [])
    ],
    ({ promptRef }) =>
      promptChoices.find(promptChoice => promptChoice.promptRef === promptRef)?.promptOrder
  );
};

export const copiesAPrisonToAnotherDefendant = (
  draftResult: DraftResult,
  copyTargets: CopyDraftResultsTarget[]
): boolean => {
  const hasPrison = (resultLineId: string): boolean => {
    const result = getResultById(draftResult, resultLineId);

    return (
      !!result &&
      ((isExtendedResolvedDraftResultLine(result.resultLine) &&
        !!getPrisonPromptChoice(result.resultLine.promptChoices)) ||
        result.relation.childResultLineIds.some(hasPrison))
    );
  };

  return copyTargets.some(copyTarget => {
    const source = getResultById(draftResult, copyTarget.originalResultLineId)?.resultLine;
    const sourceMasterDefendantId =
      source && 'masterDefendantId' in source ? source.masterDefendantId : undefined;

    return (
      'offenceId' in copyTarget &&
      !!copyTarget.offenceId &&
      !!copyTarget.masterDefendantId &&
      copyTarget.masterDefendantId !== sourceMasterDefendantId &&
      hasPrison(copyTarget.originalResultLineId)
    );
  });
};
