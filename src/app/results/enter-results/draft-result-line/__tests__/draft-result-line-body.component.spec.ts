import {
  PERSONAL_SERVICE_PROMPT_REF,
  SERVED_BY_PROSECUTOR_PROMPT_REF,
  SUMMONS_APPROVED_RESULT_DEFINITION_ID
} from '../../../core/helpers';
import { ExtendedResolvedDraftResultLine } from '../../../results.interfaces';
import { DraftResultLineBodyComponent } from '../draft-result-line-body.component';

describe('DraftResultLineBodyComponent', () => {
  const bulkCivilValues = {
    [PERSONAL_SERVICE_PROMPT_REF]: false,
    [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
  };

  const createComponent = (resultDefinitionId: string): DraftResultLineBodyComponent => {
    const component = new DraftResultLineBodyComponent();
    component.resultLine = { resultDefinitionId } as ExtendedResolvedDraftResultLine;
    component.forcedPromptValues = bulkCivilValues;
    return component;
  };

  describe('forcedPromptValuesForResult', () => {
    it('should pass the application values to the summons approved result', () => {
      expect(
        createComponent(SUMMONS_APPROVED_RESULT_DEFINITION_ID).forcedPromptValuesForResult
      ).toEqual(bulkCivilValues);
    });

    it('should force nothing for any other result', () => {
      expect(createComponent('another-result-definition').forcedPromptValuesForResult).toEqual({});
    });
  });
});
