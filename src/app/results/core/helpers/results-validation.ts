import { ValidationError } from '@cpp/pdk';
import { HearingDetail } from '../../../core/model/hearing-detail';
import { Offence } from '../../../core/model/offence';
import { CourtApplication } from '../../../core/model/court-application';
import { ProsecutionCaseDetails } from '../../../core/model/shared/prosecution-case-details';
import { Defendant } from '../../../core/model/defendant';
import { BailStatus } from '../../../core/model/bail-status';
import { DraftResult, DraftResultPromptValue, OffenceLike } from '../../results.interfaces';
import {
  ResultsValidation,
  ResultsValidationDefendant,
  ResultsValidationErrors,
  ResultsValidationOffence,
  ResultsLineValidation,
  OffenceWithCaseAndDefendant
} from '../../results-validation.interfaces';
import { serializeDurationValue } from '../prompt-choices';
import { isActiveDraftResultLine, isResolvedDraftResultLine } from './result-line';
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
  defendants: HearingPersonDetails[]
): ResultsValidation => {
  return {
    hearingId: draftResult.hearingId,
    hearingDay: draftResult.hearingDay,
    courtType: hearing.jurisdictionType,
    resultLines: buildResultLines(draftResult),
    defendants: buildDefendants(defendants),
    offences: buildOffences(hearing)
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

      const prompts = (line.resultPrompts || [])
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
      if (prompts.length > 0) {
        result.prompts = prompts;
      }

      return result;
    });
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

const getDefendantBailStatusCode = (d: Defendant): string | undefined => {
  // Usage of BailStatus as an object and an array is incorrect. Created a tech ticket to address this issue.
  // CRA-441
  const rawBailStatus: BailStatus | BailStatus[] | undefined = d.personDefendant?.bailStatus;
  const bailStatuses = Array.isArray(rawBailStatus)
    ? rawBailStatus
    : rawBailStatus
    ? [rawBailStatus]
    : [];
  return bailStatuses[0]?.code;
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
        .reduce<{ offence: Offence; defendantId: string; defendantBailStatus?: string }[]>(
          (offAcc, d) => {
            const defendantBailStatus = getDefendantBailStatusCode(d);
            return offAcc.concat(
              (d.offences || []).map(offence => ({
                offence,
                defendantId: d.id,
                defendantBailStatus
              }))
            );
          },
          []
        )
        .map(({ offence, defendantId, defendantBailStatus }) => ({
          offence,
          caseUrn,
          defendantId,
          isCivil,
          defendantBailStatus
        }))
    );
  }, []);
};

const buildOffences = (hearing: HearingDetail): ResultsValidationOffence[] => {
  const uniqueOffences = new Set<string>();
  const applicationOffences: OffenceWithCaseAndDefendant[] = buildApplicationOffences(
    hearing.courtApplications || []
  );
  const caseOffences = buildCaseOffences(hearing.prosecutionCases);

  return caseOffences
    .concat(applicationOffences)
    .filter(({ offence }) => {
      if (uniqueOffences.has(offence.id)) return false;
      uniqueOffences.add(offence.id);
      return true;
    })
    .map(({ offence, caseUrn, defendantId, isCivil, defendantBailStatus }) => {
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
        isCivil
      };

      if (offence?.bailStatus) {
        result.bailStatus = offence.bailStatus.code;
      } else if (defendantBailStatus) {
        result.bailStatus = defendantBailStatus;
      }

      return result;
    });
};
