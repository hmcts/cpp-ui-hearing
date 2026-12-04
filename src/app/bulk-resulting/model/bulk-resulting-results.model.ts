import { JurisdictionType } from '../../core/model/hearing-detail';
import { DraftResultPrompt } from '../../results/results.interfaces';
import { BulkParsedResult } from './bulk-resulting-template.model';

// Reference data offers a result in bulk when its result definition group includes this value
export const BULK_RESULT_DEFINITION_GROUP = 'BulkResulting';

// AECB needs a slot booked for each case (CRA-416), which is not built yet; the service
// refuses it with AECB_NOT_SUPPORTED
export const BULK_RESULT_EXCLUDED_SHORT_CODES = ['AECB'];

// Enforcement hearings are heard in the magistrates' court
export const BULK_RESULT_HEARING_JURISDICTION: JurisdictionType = 'MAGISTRATES';

// GET /referencedata-query-api/.../result-definitions (query-result-definitions), the fields used
export interface ReferenceDataResultDefinition {
  id: string;
  shortCode: string;
  label: string;
  resultDefinitionGroup?: string;
}

export interface ReferenceDataResultDefinitionsResponse {
  resultDefinitions: ReferenceDataResultDefinition[];
}

// A result the user can choose on the results screen
export interface BulkResultDefinition {
  id: string;
  shortCode: string;
  label: string;
}

export type BulkResultDefinitionsStatus = 'idle' | 'loading' | 'loaded' | 'failed';

/**
 * loading: its prompts are being read from reference data
 * unsaved: its prompts are on screen and have not been saved
 * saved: its prompt values are saved and it applies to every selected case
 * failed: it cannot be used; errorMessage says why
 */
export type BulkResultStatus = 'loading' | 'unsaved' | 'saved' | 'failed';

export interface BulkResultEntry {
  // local to the screen, so the same result can be told apart if chosen twice
  id: string;
  shortCode: string;
  label: string;
  status: BulkResultStatus;
  parsedResult: BulkParsedResult | null;
  resultPrompts: DraftResultPrompt[];
  errorMessage: string | null;
}
