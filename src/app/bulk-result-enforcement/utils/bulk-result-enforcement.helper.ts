import { flatten, keyBy } from 'lodash-es';
import { v4 as uuid } from 'uuid';
import { AttendanceTypeEnum, omitUndefined } from '../../core';
import {
  formatDraftResultPromptValue,
  isEmptyValue,
  isOptionalPromptChoice,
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

function hasSummaryValue(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  return !isEmptyValue(value);
}

function buildPromptChoiceRows(
  promptChoices: PromptChoice[],
  enteredPrompts: DraftResultPrompt[]
): CheckResultInformationRow[] {
  const enteredPromptsByRef = keyBy(enteredPrompts, 'promptRef');

  const durationRefs = new Set(
    promptChoices.filter(choice => choice.type === 'DURATION').map(choice => choice.promptRef)
  );

  return promptChoices
    .filter(choice => {
      // ONEOF is shown as Result details. INTM may be part of a duration.
      if (
        choice.type === 'ONEOF' ||
        (choice.type === 'INTM' && durationRefs.has(choice.promptRef))
      ) {
        return false;
      }

      // Allocation can populate optional prompts such as the next hearing's courtroom.
      return (
        isRequiredPromptChoice(choice) ||
        (isOptionalPromptChoice(choice) &&
          hasSummaryValue(enteredPromptsByRef[choice.promptRef]?.value))
      );
    })
    .map(choice => {
      const enteredPrompt = enteredPromptsByRef[choice.promptRef];
      return {
        label: choice.label,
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

  rows.push(...buildPromptChoiceRows(result.promptChoices, result.enteredResultPrompts));

  const child = result.children.find(child => child.resolvedResult && child.resolvedResultLabel);
  if (child) {
    rows.push({ label: 'Next hearing', value: child.label });
    rows.push(...buildPromptChoiceRows(child.promptChoices, child.enteredResultPrompts));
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
      // The form checks trimmed TXT lengths. The batch service checks the exact text sent.
      const serializedValue = serializeDraftResultPromptValue(type, value);
      const submittedValue = type === 'TXT' ? serializedValue.trim() : serializedValue;
      const welshText = welshValue ? String(welshValue) : undefined;

      // The service refuses empty text, so blank text (an address line of spaces,
      // for example) is left out, as an unanswered prompt is.
      if (type === 'TXT' && !submittedValue) {
        return [];
      }

      return omitUndefined({
        id,
        promptRef,
        label,
        value: submittedValue,
        welshValue: (type === 'TXT' ? welshText?.trim() : welshText) || undefined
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
}

type DefinitionFields = Pick<
  TemplateResultLine,
  'category' | 'nonStandaloneAncillaryResult' | 'autoPopulateBooleanResult'
>;

const TEMPLATE_CATEGORIES: ReadonlyArray<TemplateResultLine['category']> = ['A', 'I', 'F'];

// Raised when a result to be sent has no usable category (A, I or F) in its
// parsed definition. The bulk API requires one on every line, so the batch
// isn't sent.
export class MissingResultCategoryError extends Error {
  constructor(public readonly shortCodes: string[]) {
    super(`No result category for ${shortCodes.join(', ')}`);
    this.name = 'MissingResultCategoryError';
  }
}

interface LineToSend {
  shortCode: string;
  resultLabel: string;
  parsed: ResolvedParsedResult;
  enteredResultPrompts: DraftResultPrompt[];
}

interface ParentLineToSend extends LineToSend {
  children: LineToSend[];
}

interface CategorisedLine extends LineToSend {
  parsed: ResolvedParsedResult & { category: TemplateResultLine['category'] };
}

interface CategorisedParentLine extends CategorisedLine {
  children: CategorisedLine[];
}

function isCategorised(line: LineToSend): line is CategorisedLine {
  return TEMPLATE_CATEGORIES.includes(line.parsed.category);
}

function isCategorisedParent(line: ParentLineToSend): line is CategorisedParentLine {
  return isCategorised(line) && line.children.every(isCategorised);
}

// The definition fields the bulk resulting service compares with reference
// data, taken from the parsed result as Manage Hearing does when sharing.
// false is kept; undefined, null and blank values are left out.
function definitionFieldsOf({ parsed }: CategorisedLine): DefinitionFields {
  const autoPopulateBooleanResult =
    typeof parsed.autoPopulateBooleanResult === 'string'
      ? parsed.autoPopulateBooleanResult.trim() || undefined
      : undefined;

  return {
    category: parsed.category,
    ...omitUndefined({
      nonStandaloneAncillaryResult: parsed.nonStandaloneAncillaryResult ?? undefined,
      autoPopulateBooleanResult
    })
  };
}

function collectLinesToSend(
  resolvedResultEntries: BulkResultEnforcementResolvedResult[]
): ParentLineToSend[] {
  return resolvedResultEntries.reduce<ParentLineToSend[]>((lines, result) => {
    if (!result.resolvedResultLabel || !isResolvedParsedResult(result.resolvedResult)) {
      return lines;
    }
    const children = result.children
      .filter(
        (
          child
        ): child is BulkResultEnforcementChildResultPrompts & {
          resolvedResult: ResolvedParsedResult;
        } => !!child.resolvedResultLabel && isResolvedParsedResult(child.resolvedResult)
      )
      .map(child => ({
        shortCode: child.shortCode,
        resultLabel: child.resolvedResultLabel as string,
        parsed: child.resolvedResult,
        enteredResultPrompts: child.enteredResultPrompts
      }));

    return [
      ...lines,
      {
        // shortCode is only ever null before a result is chosen, at which point
        // resolvedResultLabel (checked above) can't be set either. It is the
        // selected code, not the parsed one, which reference data returns in
        // lower case.
        shortCode: result.shortCode as string,
        resultLabel: result.resolvedResultLabel,
        parsed: result.resolvedResult,
        enteredResultPrompts: result.enteredResultPrompts,
        children
      }
    ];
  }, []);
}

// Every line, parent and child, must have a category; otherwise the short
// codes without one (upper case, once each, in order) are thrown.
function requireCategories(lines: ParentLineToSend[]): CategorisedParentLine[] {
  const shortCodesWithoutCategory = Array.from(
    new Set(
      flatten(lines.map((line): LineToSend[] => [line, ...line.children]))
        .filter(line => !isCategorised(line))
        .map(line => line.shortCode.toUpperCase())
    )
  );
  if (shortCodesWithoutCategory.length > 0) {
    throw new MissingResultCategoryError(shortCodesWithoutCategory);
  }

  return lines.filter(isCategorisedParent);
}

function toTemplateResultLine(
  line: CategorisedLine,
  lineId: string,
  childLineIds: string[] = []
): TemplateResultLine {
  return {
    lineId,
    ...(childLineIds.length > 0 ? { childLineIds } : {}),
    resultDefinitionId: line.parsed.resultDefinitionId,
    shortCode: line.shortCode,
    resultLabel: line.resultLabel,
    level: mapResultLevel(line.parsed.resultLevel),
    ...definitionFieldsOf(line),
    prompts: buildTemplatePrompts(line.enteredResultPrompts)
  };
}

// Builds the POST /batches payload from the current selection.
export function buildBatchSubmission({
  selectedHearingIds,
  courtCentreId,
  hearingDate,
  resolvedResultEntries,
  attendanceType
}: BuildBatchSubmissionParams): BatchSubmission {
  const lines = requireCategories(collectLinesToSend(resolvedResultEntries));

  const template = flatten(
    lines.map((line): TemplateResultLine[] => {
      const childLineIds = line.children.map(() => uuid());

      return [
        toTemplateResultLine(line, uuid(), childLineIds),
        ...line.children.map((child, index) => toTemplateResultLine(child, childLineIds[index]))
      ];
    })
  );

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

// CppHttp posts with responseType 'text', so a refused submission's problem body
// arrives as a JSON string. Anything that isn't a problem object (e.g. a
// gateway's HTML page) yields an empty problem, and so the default message.
function readBatchSubmissionProblem(error: unknown): BatchSubmissionProblem {
  let body = (error as { error?: unknown } | null)?.error;

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return {};
    }
  }

  return typeof body === 'object' && body !== null ? body : {};
}

export function mapBatchSubmissionErrorToMessage(
  error: unknown,
  template: TemplateResultLine[] = []
): string {
  if (error instanceof MissingResultCategoryError) {
    const shortCodes = error.shortCodes.join(', ');

    return error.shortCodes.length === 1
      ? `${shortCodes} cannot be shared in bulk because its result category is missing from reference data. Remove the result or contact support.`
      : `${shortCodes} cannot be shared in bulk because their result categories are missing from reference data. Remove these results or contact support.`;
  }

  const { code, templateProblems } = readBatchSubmissionProblem(error);

  if (code === 'TEMPLATE_INVALID' && Array.isArray(templateProblems)) {
    for (const problem of templateProblems) {
      if (problem?.check !== 'PROMPT_VALUE') {
        continue;
      }
      const line = template[problem.lineIndex];
      const match = /^prompts\[(\d+)\]\.(?:value|welshValue)$/.exec(problem.field);
      const prompt = match && line?.prompts[Number(match[1])];
      if (prompt?.label) {
        return `Check the value entered for ${
          prompt.label
        } (${line.shortCode.toUpperCase()}) and try again.`;
      }
    }
  }

  return (code && BATCH_SUBMISSION_ERROR_MESSAGES[code]) || DEFAULT_BATCH_SUBMISSION_ERROR_MESSAGE;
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
