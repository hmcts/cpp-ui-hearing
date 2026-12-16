import { InjectionToken } from '@angular/core';
import { ResolvedDraftResultLine, UnresolvedDraftResultLine } from '../../results.interfaces';

export interface DraftResultLineContext {
  resultLine: ResolvedDraftResultLine | UnresolvedDraftResultLine;
}

// Lets descendants (e.g. prompt choices rendered deep within
// cpp-result-prompts-form) look up the enclosing result line without
// importing DraftResultLineComponent directly, which would otherwise create a
// circular module dependency back through result-prompts-form.
export const DRAFT_RESULT_LINE_CONTEXT = new InjectionToken<DraftResultLineContext>(
  'DraftResultLineContext'
);
