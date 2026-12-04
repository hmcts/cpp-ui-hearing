import {
  ChildResultDefinitionRuleType,
  ParsedResult,
  ResolvedParsedResult
} from '../../results/results.interfaces';
import {
  BULK_RESULT_DEFINITION_GROUP,
  BulkParsedResult,
  BULK_RESULT_EXCLUDED_SHORT_CODES,
  BulkResultDefinition,
  ReferenceDataResultDefinition,
  ReferenceDataResultDefinitionsResponse
} from '../model';

// Child results the user would have to add; the results screen has no way to add them
const REQUIRED_CHILD_RULE_TYPES: ChildResultDefinitionRuleType[] = [
  'mandatory',
  'oneOf',
  'atleastOneOf'
];

export const BULK_RESULT_ERROR_MESSAGES = {
  NOT_FOUND:
    'This result is not available for the hearing date. Delete it and select another result',
  NEEDS_CHILD_RESULT:
    'This result cannot be used in bulk resulting. Delete it and select another result',
  UNAVAILABLE: 'Sorry, there is a problem with the service. Delete the result and try again later'
};

/**
 * Whether a result definition group holds the given group. The group is a comma-separated
 * list, so it is split on commas, each value trimmed and compared without case.
 */
export function hasResultDefinitionGroup(
  resultDefinitionGroup: string | undefined | null,
  group: string
): boolean {
  const wanted = group.toLowerCase();
  return (resultDefinitionGroup ?? '')
    .split(',')
    .some(value => value.trim().toLowerCase() === wanted);
}

export function isOfferedInBulk(resultDefinition: ReferenceDataResultDefinition): boolean {
  return (
    hasResultDefinitionGroup(
      resultDefinition.resultDefinitionGroup,
      BULK_RESULT_DEFINITION_GROUP
    ) &&
    !BULK_RESULT_EXCLUDED_SHORT_CODES.includes((resultDefinition.shortCode ?? '').toUpperCase())
  );
}

export function toBulkResultDefinitions(
  response: ReferenceDataResultDefinitionsResponse | null | undefined
): BulkResultDefinition[] {
  return (response?.resultDefinitions ?? [])
    .filter(isOfferedInBulk)
    .map(({ id, shortCode, label }) => ({ id, shortCode, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

// The definitions whose short code or label contains the text typed, ignoring case
export function filterBulkResultDefinitions(
  resultDefinitions: BulkResultDefinition[],
  text: string
): BulkResultDefinition[] {
  const typed = (text ?? '').trim().toLowerCase();
  if (!typed) {
    return resultDefinitions;
  }
  return resultDefinitions.filter(
    ({ shortCode, label }) =>
      shortCode.toLowerCase().includes(typed) || label.toLowerCase().includes(typed)
  );
}

export function toBulkResultDefinitionTitle(resultDefinition: BulkResultDefinition): string {
  return `${resultDefinition.label} (${resultDefinition.shortCode})`;
}

/**
 * Whether a resolved parsed result has the category the template must send. Reference data
 * leaves out a field that has no value, so a definition without a category has none here.
 */
export function hasCategory(parsedResult: ResolvedParsedResult): parsedResult is BulkParsedResult {
  const { category } = parsedResult as Partial<BulkParsedResult>;
  return typeof category === 'string' && category.trim() !== '';
}

/**
 * Why a parsed result cannot be used in bulk, or null when it can. A result that needs a
 * child result (such as AECB with its next hearing) is refused, as is one that needs a
 * yes/no decision with child results (conditional mandatory), one excluded from results
 * (the service refuses it), one without a category (the service refuses a template line
 * without one) and a short code that reference data does not resolve for the hearing date.
 */
export function toParsedResultError(parsedResult: ParsedResult | null | undefined): string | null {
  if (!parsedResult || !('resultDefinitionId' in parsedResult)) {
    return BULK_RESULT_ERROR_MESSAGES.NOT_FOUND;
  }
  if (
    BULK_RESULT_EXCLUDED_SHORT_CODES.includes((parsedResult.shortCode ?? '').toUpperCase()) ||
    parsedResult.conditionalMandatory ||
    parsedResult.excludedFromResults ||
    !hasCategory(parsedResult) ||
    (parsedResult.childResultDefinitions ?? []).some(child =>
      REQUIRED_CHILD_RULE_TYPES.includes(child.ruleType)
    )
  ) {
    return BULK_RESULT_ERROR_MESSAGES.NEEDS_CHILD_RESULT;
  }
  return null;
}
