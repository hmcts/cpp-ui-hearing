import { ValidationError } from '@cpp/pdk';
import { HearingDetail } from '../../../core/model/hearing-detail';
import { BailStatus } from '../../../core/model/bail-status';
import { CourtApplication } from '../../../core/model/court-application';
import { ProsecutionCaseDetails } from '../../../core/model/shared/prosecution-case-details';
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
        defendantId: hearingPersonDetails.defendantId
      }))
    );
  }, []);
};

/**
 * The defendant-level bail status code for a case defendant. The model types
 * `personDefendant.bailStatus` as an array, but the hearing payload carries a single object per
 * case defendant, so both shapes are accepted.
 */
const getDefendantBailStatusCode = (
  bailStatus: BailStatus | BailStatus[] | undefined
): string | undefined => {
  const current = Array.isArray(bailStatus) ? bailStatus[0] : bailStatus;
  return current?.code;
};

const buildCaseOffences = (
  prosecutionCases: ProsecutionCaseDetails[]
): OffenceWithCaseAndDefendant[] => {
  return (prosecutionCases || []).reduce<OffenceWithCaseAndDefendant[]>((acc, kase) => {
    const caseUrn = kase.prosecutionCaseIdentifier?.caseURN;
    return acc.concat(
      (kase.defendants || []).reduce<OffenceWithCaseAndDefendant[]>((offAcc, d) => {
        const defendantBailStatusCode = getDefendantBailStatusCode(d.personDefendant?.bailStatus);
        return offAcc.concat(
          (d.offences || []).map(offence => ({
            offence,
            caseUrn,
            defendantId: d.id,
            defendantBailStatusCode
          }))
        );
      }, [])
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
    .map(({ offence, caseUrn, defendantId, defendantBailStatusCode }) => {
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
        defendantId
      };

      // Offence-level status wins; custody is often recorded only on the defendant, so fall back
      // to it — otherwise remand-dependent validator rules (e.g. DR-BAIL-016) never fire.
      if (offence?.bailStatus) {
        result.bailStatus = offence.bailStatus.code;
      } else if (defendantBailStatusCode) {
        result.bailStatus = defendantBailStatusCode;
      }

      return result;
    });
};
