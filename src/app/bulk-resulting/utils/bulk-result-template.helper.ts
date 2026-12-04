import {
  mapDraftResultPromptsToShareableResultPrompts,
  toSharedResultLineLevel
} from '../../results/core/helpers';
import { ShareableResultPrompt } from '../../results/results.interfaces';
import { BulkParsedResult, BulkResultEntry, TemplatePrompt, TemplateResultLine } from '../model';

/**
 * The template prompt for a shareable prompt. Only the properties the contract declares
 * are copied, because the service refuses any other property.
 */
export function toTemplatePrompt({
  id,
  promptRef,
  label,
  value,
  welshValue
}: ShareableResultPrompt): TemplatePrompt {
  return welshValue === undefined
    ? { id, promptRef, label, value }
    : { id, promptRef, label, value, welshValue };
}

/**
 * The template line for a saved result, in the share-line shape a single hearing sends:
 * prompts mapped as for a single-hearing share (addresses flattened, one-of prompts
 * unwrapped, values serialised by type) and the level sent as CASE, DEFENDANT or OFFENCE.
 * The line carries no target ids, result line ids or dates; the service adds them for each
 * hearing. Optional fields are sent only when the definition has them, and no property the
 * contract does not declare is sent. A result added on the bulk screen has no child lines,
 * so childLineIds is never sent.
 */
export function toTemplateResultLine(
  parsedResult: BulkParsedResult,
  resultPrompts: BulkResultEntry['resultPrompts'],
  lineId: string
): TemplateResultLine {
  const {
    resultDefinitionId,
    shortCode,
    label,
    resultLevel,
    category,
    nonStandaloneAncillaryResult,
    autoPopulateBooleanResult
  } = parsedResult;

  const line: TemplateResultLine = {
    lineId,
    resultDefinitionId,
    shortCode,
    resultLabel: label,
    level: toSharedResultLineLevel(resultLevel),
    category,
    prompts: mapDraftResultPromptsToShareableResultPrompts(resultPrompts ?? []).map(
      toTemplatePrompt
    )
  };
  if (typeof nonStandaloneAncillaryResult === 'boolean') {
    line.nonStandaloneAncillaryResult = nonStandaloneAncillaryResult;
  }
  if (autoPopulateBooleanResult) {
    line.autoPopulateBooleanResult = autoPopulateBooleanResult;
  }
  return line;
}

/**
 * The template sent with a batch: one line for each saved result, in the order the
 * results were added (the order is significant to the service). A line's lineId is the
 * result's own id, a uuid unique on the screen, so the same results always give the same
 * template and a resend of the batch after a 503 carries the same content. A result that
 * is not saved, or has no parsed definition, is left out.
 */
export function toTemplateResultLines(results: BulkResultEntry[]): TemplateResultLine[] {
  return (results ?? [])
    .filter(
      (result): result is BulkResultEntry & { parsedResult: BulkParsedResult } =>
        result.status === 'saved' && !!result.parsedResult
    )
    .map(result => toTemplateResultLine(result.parsedResult, result.resultPrompts, result.id));
}
