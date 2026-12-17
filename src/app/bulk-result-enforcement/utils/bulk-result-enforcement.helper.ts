import { flatten, keyBy } from 'lodash-es';
import { v4 as uuid } from 'uuid';
import { AttendanceTypeEnum, omitUndefined } from '../../core';
import {
  formatDraftResultPromptValue,
  isRequiredPromptChoice,
  serializeDraftResultPromptValue
} from '../../results/core/helpers';
import {
  DraftResultPrompt,
  ParsedResult,
  PromptChoice,
  ResolvedParsedResult
} from '../../results/results.interfaces';
import {
  BatchSubmission,
  BatchSubmissionProblem,
  BulkResultEnforcementChildResultPrompts,
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup,
  BulkResultEnforcementResolvedResult,
  BulkResultEnforcementResultDefinition,
  TemplatePrompt,
  TemplateResultLine
} from '../model';
import { CheckResultInformationGroup, CheckResultInformationRow } from '../components';

// NHMC ("Next hearing in magistrates' court") results/children never get a
// prompts form of their own (see the nhmcLink template branch in
// result-information.component.html) - whether one has an allocated hearing
// is surfaced as a Continue-time validation error (see
// ResultInformationComponent.buildMissingHearingErrors), the same way every
// other result type's required fields are validated, rather than as a
// Continue-button readiness gate.
export function requiresAllocatedHearing(shortCode: string | null): boolean {
  return shortCode?.toUpperCase() === 'NHMC';
}

function isChildReadyToContinue(child: BulkResultEnforcementChildResultPrompts): boolean {
  return child.resolvedResultLabel !== null && child.resolveResultError === null;
}

export function isResultReadyToContinue(result: BulkResultEnforcementResolvedResult): boolean {
  if (result.shortCode === null) {
    return true;
  }

  return (
    result.resolvedResultLabel !== null &&
    result.resolveResultError === null &&
    result.childrenResolved &&
    result.children.every(isChildReadyToContinue)
  );
}

export function toHearings(
  groups: BulkResultEnforcementHearingGroup[]
): BulkResultEnforcementHearing[] {
  return groups.reduce<BulkResultEnforcementHearing[]>(
    (hearings, group) =>
      hearings.concat(
        group.hearings.map(hearing => ({
          id: hearing.hearingId,
          caseId: hearing.cases[0]?.caseId ?? '',
          hearingDate: group.hearingDate,
          courtRoomId: group.courtRoomId,
          courtRoomName: group.courtRoomName,
          hearingType: hearing.hearingType,
          businessType: hearing.businessType,
          defendantName: hearing.defendantName,
          firstName: hearing.firstName,
          lastName: hearing.lastName,
          organisationName: hearing.organisationName,
          dateOfBirth: hearing.dateOfBirth,
          accountNumber: hearing.accountNumber,
          urn: hearing.urn,
          offences: hearing.offenceTitles,
          failedToShare: hearing.failedToShare
        }))
      ),
    []
  );
}

export function groupHearingsIntoSections(
  hearings: BulkResultEnforcementHearing[]
): BulkResultEnforcementCourtRoomSection[] {
  const failedHearings = hearings.filter(hearing => hearing.failedToShare);
  const normalHearings = hearings.filter(hearing => !hearing.failedToShare);

  const sectionsByKey = new Map<string, BulkResultEnforcementCourtRoomSection>();

  normalHearings.forEach(hearing => {
    const key = `${hearing.hearingDate}|${hearing.courtRoomId}`;
    const section = sectionsByKey.get(key);
    if (section) {
      section.hearings.push(hearing);
      return;
    }
    sectionsByKey.set(key, {
      key,
      hearingDate: hearing.hearingDate,
      courtRoomName: hearing.courtRoomName,
      judiciary: hearing.judiciary,
      failedToShare: false,
      hearings: [hearing]
    });
  });

  const sections = Array.from(sectionsByKey.values());

  if (failedHearings.length === 0) {
    return sections;
  }

  // Failed-to-share hearings can arrive as separate API groups per courtroom; they're
  // merged into a single section here (no courtroom) and always shown first, per CRA-399.
  // The backend already returns them in surname/business-name order, so no client-side
  // sort is applied here.
  const failedSection: BulkResultEnforcementCourtRoomSection = {
    key: `${failedHearings[0].hearingDate}|failed`,
    hearingDate: failedHearings[0].hearingDate,
    courtRoomName: '',
    failedToShare: true,
    hearings: [...failedHearings]
  };

  return [failedSection, ...sections];
}

// For a ONEOF prompt choice, the captured result prompt's own value is itself
// a nested result prompt representing the chosen child — its label is the
// human-readable selection (e.g. "Defendant to attend the next hearing").
function getOneOfSelectionLabel(resultPrompts: DraftResultPrompt[]): string | null {
  const oneOfPrompt = resultPrompts.find(resultPrompt => resultPrompt.type === 'ONEOF');
  const selection = oneOfPrompt?.value as { label?: string } | undefined;

  return selection?.label ?? null;
}

// Mirrors the filtering cpp-result-prompts-form applies when
// includeSaveDraftResult is false: only required prompt choices are ever
// rendered/filled in, and an INTM choice
// sharing a promptRef with a DURATION is just that DURATION's sub-component
// rather than a field of its own.
function selectDisplayablePromptChoices(promptChoices: PromptChoice[]): PromptChoice[] {
  const durationRefs = new Set(
    promptChoices.filter(promptChoice => promptChoice.type === 'DURATION').map(pc => pc.promptRef)
  );

  return promptChoices.filter(
    promptChoice =>
      isRequiredPromptChoice(promptChoice) &&
      !(promptChoice.type === 'INTM' && durationRefs.has(promptChoice.promptRef))
  );
}

// A formatter for one prompt type misbehaving on an unexpected value shape
// shouldn't take down the whole "Check your selection" page — fall back to a
// blank value for that one row instead of letting the error propagate.
function formatEnteredPromptValue(enteredPrompt: DraftResultPrompt): string {
  try {
    return formatDraftResultPromptValue(enteredPrompt.type, enteredPrompt.value);
  } catch {
    return '';
  }
}

function buildPromptChoiceRows(
  promptChoices: PromptChoice[],
  enteredPrompts: DraftResultPrompt[]
): CheckResultInformationRow[] {
  const enteredPromptsByRef = keyBy(enteredPrompts, 'promptRef');

  return promptChoices.map(promptChoice => {
    const enteredPrompt = enteredPromptsByRef[promptChoice.promptRef];
    return {
      label: promptChoice.label,
      value: enteredPrompt ? formatEnteredPromptValue(enteredPrompt) : ''
    };
  });
}

export function buildCheckResultInformationRows(
  result: BulkResultEnforcementResolvedResult | undefined
): CheckResultInformationRow[] {
  if (!result || !result.resolvedResultLabel) {
    return [];
  }

  const rows: CheckResultInformationRow[] = [
    { label: 'Result', value: result.resolvedResultLabel }
  ];

  const resultDetails = getOneOfSelectionLabel(result.enteredResultPrompts);
  if (resultDetails) {
    rows.push({ label: 'Result details', value: resultDetails });
  }

  // The ONEOF choice itself (if any) is already covered by the "Result
  // details" row above — every other required field on the result gets its
  // own row here, which is what was missing for result types with no ONEOF
  // and no mandatory child (e.g. "Enforcement warrant with bail (dated)").
  const otherPromptChoices = selectDisplayablePromptChoices(result.promptChoices).filter(
    promptChoice => promptChoice.type !== 'ONEOF'
  );
  rows.push(...buildPromptChoiceRows(otherPromptChoices, result.enteredResultPrompts));

  const child = result.children.find(child => child.resolvedResult && child.resolvedResultLabel);
  if (child) {
    rows.push({ label: 'Next hearing', value: child.label });
    rows.push(
      ...buildPromptChoiceRows(
        selectDisplayablePromptChoices(child.promptChoices).filter(
          promptChoice => promptChoice.type !== 'ONEOF'
        ),
        child.enteredResultPrompts
      )
    );
  }

  return rows;
}

export function buildCheckResultInformationGroups(
  results: BulkResultEnforcementResolvedResult[]
): CheckResultInformationGroup[] {
  const resolvedResults = results.filter(result => result.resolvedResultLabel);

  return resolvedResults.map((result, index) => ({
    label: `Result ${index + 1} of ${resolvedResults.length}`,
    rows: buildCheckResultInformationRows(result)
  }));
}

export function toHearingsById(
  hearings: BulkResultEnforcementHearing[]
): Record<string, BulkResultEnforcementHearing> {
  return hearings.reduce<Record<string, BulkResultEnforcementHearing>>((hearingsById, hearing) => {
    hearingsById[hearing.id] = hearing;
    return hearingsById;
  }, {});
}

function isResolvedParsedResult(result: ParsedResult | null): result is ResolvedParsedResult {
  return !!result && 'resultDefinitionId' in result;
}

function mapResultLevel(
  resultLevel: ResolvedParsedResult['resultLevel']
): TemplateResultLine['level'] {
  return resultLevel === 'C' ? 'CASE' : resultLevel === 'D' ? 'DEFENDANT' : 'OFFENCE';
}

// Serialises a draft result prompt onto the wire shape the batch submission
// sends a prompt in: an ADDRESS/NAMEADDRESS prompt's value (its component
// child prompts) is recursively mapped and flattened into the parent's
// prompts list rather than nested, and a ONEOF prompt's value (the single
// chosen child) is unwrapped by recursing directly on it, rather than left
// wrapped. Kept local to this feature (mirrors the equivalent mapping in
// results.service.ts's share-draft-result flow) rather than shared, so this
// change doesn't touch the results feature's service/tests.
function mapDraftResultPromptToTemplatePrompt({
  promptId: id,
  promptRef,
  label,
  type,
  value,
  welshValue
}: DraftResultPrompt): TemplatePrompt | TemplatePrompt[] {
  switch (type) {
    case 'ADDRESS':
    case 'NAMEADDRESS': {
      return flatten((value as DraftResultPrompt[]).map(mapDraftResultPromptToTemplatePrompt));
    }

    case 'ONEOF':
      return mapDraftResultPromptToTemplatePrompt(value as DraftResultPrompt);

    default: {
      const serializedValue = serializeDraftResultPromptValue(type, value);

      return omitUndefined({
        id,
        promptRef,
        label,
        value: serializedValue,
        welshValue: welshValue ? String(welshValue) : undefined
      });
    }
  }
}

function buildTemplatePrompts(enteredResultPrompts: DraftResultPrompt[]): TemplatePrompt[] {
  return flatten(enteredResultPrompts.map(mapDraftResultPromptToTemplatePrompt));
}

export interface BuildBatchSubmissionParams {
  selectedHearingIds: string[];
  courtCentreId: string;
  hearingDate: string;
  resolvedResultEntries: BulkResultEnforcementResolvedResult[];
  attendanceType: AttendanceTypeEnum;
  resultDefinitionCategoriesByShortCode: Record<
    string,
    BulkResultEnforcementResultDefinition['category']
  >;
}

// A result/child not in that lookup (e.g. a mandatory child result, which
// isn't part of the bulk-resulting result-definitions list used to populate
// the dropdown) falls back to 'A' (Ancillary) rather than leaving category
// unset, since the backend requires it on every TemplateResultLine.
function resolveCategory(
  shortCode: string,
  resultDefinitionCategoriesByShortCode: Record<
    string,
    BulkResultEnforcementResultDefinition['category']
  >
): BulkResultEnforcementResultDefinition['category'] {
  return resultDefinitionCategoriesByShortCode[shortCode] ?? 'A';
}

// Builds the POST /batches payload from the current selection.
export function buildBatchSubmission({
  selectedHearingIds,
  courtCentreId,
  hearingDate,
  resolvedResultEntries,
  attendanceType,
  resultDefinitionCategoriesByShortCode
}: BuildBatchSubmissionParams): BatchSubmission {
  const template: TemplateResultLine[] = [];

  resolvedResultEntries.forEach(result => {
    if (!result.resolvedResultLabel || !isResolvedParsedResult(result.resolvedResult)) {
      return;
    }
    const resolvedResult = result.resolvedResult;
    // shortCode is only ever null before a result is chosen, at which point
    // resolvedResultLabel (checked above) can't be set either.
    const shortCode = result.shortCode as string;

    const resolvedChildren = result.children.filter(
      (
        child
      ): child is BulkResultEnforcementChildResultPrompts & {
        resolvedResult: ResolvedParsedResult;
      } => !!child.resolvedResultLabel && isResolvedParsedResult(child.resolvedResult)
    );
    const childLineIds = resolvedChildren.map(() => uuid());

    template.push({
      lineId: uuid(),
      ...(childLineIds.length > 0 ? { childLineIds } : {}),
      resultDefinitionId: resolvedResult.resultDefinitionId,
      shortCode,
      resultLabel: result.resolvedResultLabel,
      level: mapResultLevel(resolvedResult.resultLevel),
      category: resolveCategory(shortCode, resultDefinitionCategoriesByShortCode),
      prompts: buildTemplatePrompts(result.enteredResultPrompts)
    });

    resolvedChildren.forEach((child, index) => {
      template.push({
        lineId: childLineIds[index],
        resultDefinitionId: child.resolvedResult.resultDefinitionId,
        shortCode: child.shortCode,
        resultLabel: child.resolvedResultLabel as string,
        level: mapResultLevel(child.resolvedResult.resultLevel),
        category: resolveCategory(child.shortCode, resultDefinitionCategoriesByShortCode),
        prompts: buildTemplatePrompts(child.enteredResultPrompts)
      });
    });
  });

  return {
    bulkId: uuid(),
    courtCentreId,
    hearingDate,
    hearingIds: selectedHearingIds,
    template,
    attendanceType
  };
}

const BATCH_SUBMISSION_ERROR_MESSAGES: Record<string, string> = {
  BATCH_SIZE_EXCEEDED: 'Too many cases selected. Reduce your selection and try again.',
  COURT_NOT_FOUND: 'The court centre could not be found. Please try again.',
  HEARING_NOT_FOUND:
    'One or more selected cases are no longer eligible for bulk resulting. Go back and check your selection.',
  HEARING_NOT_AT_COURT:
    'One or more selected cases are no longer eligible for bulk resulting. Go back and check your selection.',
  HEARING_NOT_ON_DATE:
    'One or more selected cases are no longer eligible for bulk resulting. Go back and check your selection.',
  HEARING_NOT_BULK_BUSINESS_TYPE:
    'One or more selected cases are no longer eligible for bulk resulting. Go back and check your selection.',
  AECB_NOT_SUPPORTED:
    'Adjournment (bulk enforcement case) and next hearing results are not yet supported for bulk resulting. Remove this result and try again.',
  TEMPLATE_INVALID:
    'The selected result cannot be applied to these cases. Please review your result selection.',
  NO_HEARINGS_TAKEN: 'All selected cases are already being processed in another batch.'
};

const DEFAULT_BATCH_SUBMISSION_ERROR_MESSAGE =
  'Something went wrong submitting your results. Please try again.';

export function mapBatchSubmissionErrorToMessage(error: unknown): string {
  const code = (error as { error?: BatchSubmissionProblem } | null)?.error?.code;

  return (code && BATCH_SUBMISSION_ERROR_MESSAGES[code]) ?? DEFAULT_BATCH_SUBMISSION_ERROR_MESSAGE;
}

export function updateHearingsSelection(
  selectedHearingIds: string[],
  hearingIds: string[],
  selected: boolean,
  maxSelection: number
): string[] {
  const updatedSelection = new Set(selectedHearingIds);

  if (!selected) {
    hearingIds.forEach(hearingId => updatedSelection.delete(hearingId));
    return Array.from(updatedSelection);
  }

  for (const hearingId of hearingIds) {
    if (updatedSelection.size >= maxSelection) {
      break;
    }
    updatedSelection.add(hearingId);
  }

  return Array.from(updatedSelection);
}
