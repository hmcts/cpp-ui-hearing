import { ValidationError } from '@cpp/pdk';
import { HearingDetail } from '../../../core/model/hearing-detail';
import { Offence } from '../../../core/model/offence';
import { CourtApplication } from '../../../core/model/court-application';
import { ProsecutionCaseDetails } from '../../../core/model/shared/prosecution-case-details';
import {
  AnyDraftResultLine,
  DraftResult,
  DraftResultPromptValue,
  OffenceLike
} from '../../results.interfaces';
import {
  ResultsValidation,
  ResultsValidationDefendant,
  ResultsValidationErrors,
  ResultsValidationOffence,
  ResultsValidationPrompt,
  ResultsLineValidation,
  OffenceWithCaseAndDefendant
} from '../../results-validation.interfaces';
import { serializeDurationValue } from '../prompt-choices';
import {
  isActiveDraftResultLine,
  isConditionalMandatoryDraftResultLine,
  isResolvedDraftResultLine
} from './result-line';
import { getChildResults } from './draft-result';
import { getApplicationSubjectAsCaseDefendant, HearingPersonDetails } from '../../../core';

export const RESULTS_VALIDATION_ERROR_ANCHOR_PREFIX = 'results-validation-error';

export const buildShareValidationErrorSummary = (
  validationErrors: Partial<ResultsValidationErrors> | null
): ValidationError[] => {
  const summary: ValidationError[] = [];
  const usedIds = new Set<string>();

  const addSummaryError = (message: string, targetId?: string) => {
    const baseId = `${RESULTS_VALIDATION_ERROR_ANCHOR_PREFIX}-${targetId ?? summary.length}`;
    let id = baseId;
    for (let suffix = 2; usedIds.has(id); suffix += 1) {
      id = `${baseId}-${suffix}`;
    }
    usedIds.add(id);
    summary.push({ id, message, shouldFocus: false });
  };

  (validationErrors?.validationIssues || []).forEach(issue => {
    const affectedOffences = (issue.affectedOffences || []).filter(offence => offence.message);
    const affectedDefendants = (issue.affectedDefendants || []).filter(
      defendant => defendant.message
    );

    if (affectedOffences.length === 0 && affectedDefendants.length === 0) {
      if (issue.message) {
        addSummaryError(issue.message);
      }
      return;
    }
    affectedOffences.forEach(offence => addSummaryError(offence.message, offence.offenceId));
    affectedDefendants.forEach(defendant =>
      addSummaryError(defendant.message, defendant.defendantId)
    );
  });

  if (summary.length === 0) {
    (validationErrors?.errorMessages || []).forEach(message => addSummaryError(message));
  }
  return summary;
};

export const buildResultsValidationRequest = (
  draftResult: DraftResult,
  hearing: HearingDetail,
  defendants: HearingPersonDetails[],
  electronicMonitoringOffences: Offence[] = []
): ResultsValidation => {
  return {
    hearingId: draftResult.hearingId,
    hearingDay: draftResult.hearingDay,
    courtType: hearing.jurisdictionType,
    resultLines: buildResultLines(draftResult),
    defendants: buildDefendants(defendants),
    offences: buildOffences(hearing, electronicMonitoringOffences)
  };
};

const buildResultLines = (draftResult: DraftResult): ResultsLineValidation[] => {
  return Object.values(draftResult.resultLines || {})
    .filter(isActiveDraftResultLine)
    .filter(isResolvedDraftResultLine)
    .filter((line): line is typeof line & OffenceLike => 'offenceId' in line)
    .map(line => {
      const concurrent = line.resultPrompts.find(p => p.promptRef === 'concurrent');
      const consecutive = line.resultPrompts.find(
        p => p.promptRef === 'consecutiveToOffenceNumber'
      );

      const result: ResultsLineValidation = {
        resultLineId: line.resultLineId,
        shortCode: line.shortCode,
        label: line.label,
        defendantId: line.defendantId,
        offenceId: line.offenceId
      };

      if (concurrent !== undefined) {
        result.isConcurrent = concurrent.value as boolean;
      }

      if (consecutive && consecutive.value) {
        result.consecutiveToOffence = consecutive.value as string;
      }

      if (line.category) {
        result.category = line.category;
      }

      const prompts: ResultsValidationPrompt[] = (line.resultPrompts || [])
        .filter(
          p =>
            typeof p.value === 'string' ||
            typeof p.value === 'number' ||
            typeof p.value === 'boolean' ||
            (p.type === 'DURATION' && Array.isArray(p.value))
        )
        .map(p => ({
          promptRef: p.promptRef,
          promptValue:
            p.type === 'DURATION'
              ? serializeDurationValue(p.value as DraftResultPromptValue[])
              : String(p.value)
        }));
      const conditionalAnswer = buildConditionalMandatoryAnswer(draftResult, line);
      if (conditionalAnswer) {
        prompts.push(conditionalAnswer);
      }
      if (prompts.length > 0) {
        result.prompts = prompts;
      }

      return result;
    });
};

/**
 * A conditional-mandatory result (e.g. ELMONDET "Is electronic monitoring required (bail)") is a
 * Yes/No question. The UI records the answer only as the presence of the child result line whose
 * definition is the "Yes" child (`childOfTrueResponse !== false`), see
 * `DraftResultBuilderService.toggleConditionalMandatoryChild`. The validator sees a flat list of
 * result lines with no parent/child links, so the answer is sent as a prompt keyed by the line's
 * own short code, e.g. `{ promptRef: 'ELMONDET', promptValue: 'Yes' }` (DR-EMON-017).
 */
const buildConditionalMandatoryAnswer = (
  draftResult: DraftResult,
  line: AnyDraftResultLine
): ResultsValidationPrompt | undefined => {
  if (!isConditionalMandatoryDraftResultLine(line)) {
    return undefined;
  }
  const yesChild = (line.childResultDefinitions || []).find(
    child => child.childOfTrueResponse !== false
  );
  const isYes =
    !!yesChild &&
    getChildResults(draftResult, line.resultLineId)
      .map(child => child?.resultLine)
      .some(
        childLine =>
          !!childLine &&
          !childLine.deleted &&
          childLine.shortCode?.toUpperCase() === yesChild.shortCode?.toUpperCase()
      );
  return { promptRef: line.shortCode.toUpperCase(), promptValue: isYes ? 'Yes' : 'No' };
};

const buildDefendants = (defendants: HearingPersonDetails[]): ResultsValidationDefendant[] => {
  const seen = new Set<string>();
  return defendants
    .filter(defendant => {
      if (seen.has(defendant.defendantId)) return false;
      seen.add(defendant.defendantId);
      return true;
    })
    .map(defendant => ({
      defendantId: defendant.defendantId,
      firstName: defendant.firstName || '',
      lastName: defendant.lastName || '',
      dateOfBirth: defendant.dateOfBirth,
      masterDefendantId: defendant.masterDefendantId
    }));
};

const buildApplicationOffences = (
  courtApplications: CourtApplication[]
): OffenceWithCaseAndDefendant[] => {
  return getApplicationSubjectAsCaseDefendant(courtApplications || []).reduce<
    OffenceWithCaseAndDefendant[]
  >((acc, hearingPersonDetails) => {
    return acc.concat(
      hearingPersonDetails.offences.map(offence => ({
        offence,
        caseUrn: hearingPersonDetails.caseURN,
        defendantId: hearingPersonDetails.defendantId,
        isCivil: hearingPersonDetails.isCivil
      }))
    );
  }, []);
};

const buildCaseOffences = (
  prosecutionCases: ProsecutionCaseDetails[]
): OffenceWithCaseAndDefendant[] => {
  return (prosecutionCases || []).reduce<OffenceWithCaseAndDefendant[]>((acc, kase) => {
    const caseUrn = kase.prosecutionCaseIdentifier?.caseURN;
    let isCivil = false;
    if (kase.isCivil) {
      isCivil = kase.isCivil;
    }
    return acc.concat(
      (kase.defendants || [])
        .reduce<{ offence: Offence; defendantId: string }[]>(
          (offAcc, d) =>
            offAcc.concat((d.offences || []).map(offence => ({ offence, defendantId: d.id }))),
          []
        )
        .map(({ offence, defendantId }) => ({ offence, caseUrn, defendantId, isCivil }))
    );
  }, []);
};

const buildOffences = (
  hearing: HearingDetail,
  electronicMonitoringOffences: Offence[] = []
): ResultsValidationOffence[] => {
  const uniqueOffences = new Set<string>();
  const applicationOffences: OffenceWithCaseAndDefendant[] = buildApplicationOffences(
    hearing.courtApplications || []
  );
  const caseOffences = buildCaseOffences(hearing.prosecutionCases);
  const electronicMonitoringOffenceIds = new Set(electronicMonitoringOffences.map(({ id }) => id));

  return caseOffences
    .concat(applicationOffences)
    .filter(({ offence }) => {
      if (uniqueOffences.has(offence.id)) return false;
      uniqueOffences.add(offence.id);
      return true;
    })
    .map(({ offence, caseUrn, defendantId, isCivil }) => {
      let isConvicted = !!offence.convictionDate;
      if (isConvicted && offence?.verdict?.isDeleted) {
        isConvicted = false;
      }

      const result: ResultsValidationOffence = {
        offenceId: offence.id,
        offenceCode: offence.offenceCode,
        offenceTitle: offence.offenceTitle,
        orderIndex: offence.orderIndex,
        caseUrn,
        hasExistingCtlRecord: !!offence.custodyTimeLimit,
        isConvicted,
        defendantId,
        isCivil,
        hasActiveElectronicMonitoring: electronicMonitoringOffenceIds.has(offence.id)
      };

      if (offence?.bailStatus) {
        result.bailStatus = offence.bailStatus.code;
      }

      return result;
    });
};
