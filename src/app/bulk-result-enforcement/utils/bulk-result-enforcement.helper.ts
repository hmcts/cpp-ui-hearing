import { keyBy } from 'lodash-es';
import { formatDraftResultPromptValue, isRequiredPromptChoice } from '../../results/core/helpers';
import { DraftResultPrompt, PromptChoice } from '../../results/results.interfaces';
import {
  BulkResultEnforcementCourtRoomSection,
  BulkResultEnforcementHearing,
  BulkResultEnforcementHearingGroup,
  BulkResultEnforcementResolvedResult
} from '../model';
import { CheckResultInformationGroup, CheckResultInformationRow } from '../components';

export function isResultReadyToContinue(result: BulkResultEnforcementResolvedResult): boolean {
  if (result.shortCode === null) {
    return true;
  }

  return (
    result.resolvedResultLabel !== null &&
    result.resolveResultError === null &&
    result.childrenResolved &&
    result.children.every(
      child => child.resolvedResultLabel !== null && child.resolveResultError === null
    )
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
