import { ResolvedParsedResult } from '../../results/results.interfaces';

// POST /bulkresulting/batches, contract 0.2.0: ResultLevel
export type TemplateResultLevel = 'CASE' | 'DEFENDANT' | 'OFFENCE';

// POST /bulkresulting/batches, contract 0.2.0: TemplatePrompt (additionalProperties: false)
export interface TemplatePrompt {
  id: string;
  promptRef: string;
  label: string;
  value: string;
  welshValue?: string;
}

// POST /bulkresulting/batches, contract 0.2.0: TemplateResultLine (additionalProperties: false)
export interface TemplateResultLine {
  lineId: string;
  childLineIds?: string[];
  resultDefinitionId: string;
  shortCode: string;
  resultLabel: string;
  level: TemplateResultLevel;
  category: string;
  nonStandaloneAncillaryResult?: boolean;
  autoPopulateBooleanResult?: string;
  prompts: TemplatePrompt[];
}

/**
 * A resolved parsed result with the definition fields that reference data's notepad parse
 * returns but ResolvedParsedResult does not declare. The single-hearing draft line takes
 * them from the same response. The template needs a category, so a definition without one
 * is refused when it is parsed (toParsedResultError).
 */
export type BulkParsedResult = ResolvedParsedResult & {
  category: string;
  nonStandaloneAncillaryResult?: boolean;
  autoPopulateBooleanResult?: string;
};
