import { CourtApplication, HearingDetail } from '../../../../core';
import { CourtApplicationCase } from '../../../../core/model/court-application-case';
import {
  getForcedPromptValuesForApplication,
  getForcedPromptValuesForApplicationTarget,
  getForcedPromptValuesForResult,
  isBulkCivilApplication,
  isExParteCivilApplication,
  PERSONAL_SERVICE_PROMPT_REF,
  SERVED_BY_PROSECUTOR_PROMPT_REF,
  SUMMONS_APPROVED_RESULT_DEFINITION_ID
} from '../forced-prompt-values';

const applicationCase = (...isExParte: (boolean | undefined)[]): CourtApplicationCase =>
  ({
    prosecutionCaseId: 'case-1',
    offences: isExParte.map((value, index) => ({
      id: `offence-${index}`,
      ...(value === undefined ? {} : { civilOffence: { isExParte: value } })
    }))
  } as CourtApplicationCase);

const application = (fields: Partial<CourtApplication> = {}): CourtApplication =>
  ({ id: 'application-1', ...fields } as CourtApplication);

const bulkCivilApplication = application({
  isGroupCaseApplication: true,
  courtCivilApplication: { isCivil: true }
});
const exParteApplication = application({ courtApplicationCases: [applicationCase(true)] });

const BULK_CIVIL_VALUES = {
  [PERSONAL_SERVICE_PROMPT_REF]: false,
  [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
};
const EX_PARTE_VALUES = { [SERVED_BY_PROSECUTOR_PROMPT_REF]: true };

describe('forced prompt values', () => {
  describe('isBulkCivilApplication', () => {
    it.each([
      { name: 'no application', value: undefined, expected: false },
      {
        name: 'a single civil application',
        value: application({ courtCivilApplication: { isCivil: true } }),
        expected: false
      },
      {
        name: 'a criminal group application',
        value: application({ isGroupCaseApplication: true }),
        expected: false
      },
      {
        name: 'a group application that is not civil',
        value: application({
          isGroupCaseApplication: true,
          courtCivilApplication: { isCivil: false }
        }),
        expected: false
      },
      { name: 'a group civil application', value: bulkCivilApplication, expected: true }
    ])('should return $expected for $name', ({ value, expected }) => {
      expect(isBulkCivilApplication(value)).toBe(expected);
    });
  });

  describe('isExParteCivilApplication', () => {
    it.each([
      { name: 'no application', value: undefined, expected: false },
      { name: 'no application cases', value: application(), expected: false },
      {
        name: 'an empty list of application cases',
        value: application({ courtApplicationCases: [] }),
        expected: false
      },
      {
        name: 'a case without offences',
        value: application({
          courtApplicationCases: [{ prosecutionCaseId: 'case-1' } as CourtApplicationCase]
        }),
        expected: false
      },
      {
        name: 'offences without the civil flag',
        value: application({ courtApplicationCases: [applicationCase(undefined)] }),
        expected: false
      },
      {
        name: 'offences that are not ex-parte',
        value: application({ courtApplicationCases: [applicationCase(false)] }),
        expected: false
      },
      {
        name: 'one ex-parte offence among others',
        value: application({ courtApplicationCases: [applicationCase(false, undefined, true)] }),
        expected: true
      },
      {
        name: 'an ex-parte offence in a second case',
        value: application({
          courtApplicationCases: [applicationCase(false), applicationCase(true)]
        }),
        expected: true
      }
    ])('should return $expected for $name', ({ value, expected }) => {
      expect(isExParteCivilApplication(value)).toBe(expected);
    });
  });

  describe('getForcedPromptValuesForApplication', () => {
    it('should force nothing for an application that is neither bulk civil nor ex-parte', () => {
      expect(getForcedPromptValuesForApplication(application())).toEqual({});
    });

    it('should force nothing when there is no application', () => {
      expect(getForcedPromptValuesForApplication(undefined)).toEqual({});
    });

    it('should force served by a prosecutor to yes for an ex-parte civil application', () => {
      expect(getForcedPromptValuesForApplication(exParteApplication)).toEqual(EX_PARTE_VALUES);
    });

    it('should force personal service to no and served by a prosecutor to yes for a bulk civil application', () => {
      expect(getForcedPromptValuesForApplication(bulkCivilApplication)).toEqual(BULK_CIVIL_VALUES);
    });

    it('should apply the bulk values when a bulk civil application also has an ex-parte offence', () => {
      expect(
        getForcedPromptValuesForApplication({
          ...bulkCivilApplication,
          courtApplicationCases: [applicationCase(true)]
        })
      ).toEqual(BULK_CIVIL_VALUES);
    });

    it('should return the same object on each call so OnPush inputs do not change', () => {
      expect(getForcedPromptValuesForApplication(bulkCivilApplication)).toBe(
        getForcedPromptValuesForApplication(bulkCivilApplication)
      );
    });
  });

  describe('getForcedPromptValuesForResult', () => {
    it('should keep the application values for the summons approved result', () => {
      expect(
        getForcedPromptValuesForResult(SUMMONS_APPROVED_RESULT_DEFINITION_ID, BULK_CIVIL_VALUES)
      ).toEqual(BULK_CIVIL_VALUES);
    });

    it('should force nothing for any other result', () => {
      expect(
        getForcedPromptValuesForResult('another-result-definition', BULK_CIVIL_VALUES)
      ).toEqual({});
    });

    it('should force nothing when the application values are not given', () => {
      expect(getForcedPromptValuesForResult(SUMMONS_APPROVED_RESULT_DEFINITION_ID)).toEqual({});
    });
  });

  describe('getForcedPromptValuesForApplicationTarget', () => {
    const hearing = {
      id: 'hearing-1',
      courtApplications: [application(), { ...bulkCivilApplication, id: 'bulk-application' }]
    } as HearingDetail;

    it('should use the values of the application the line belongs to', () => {
      expect(
        getForcedPromptValuesForApplicationTarget(hearing, { applicationId: 'bulk-application' })
      ).toEqual(BULK_CIVIL_VALUES);
    });

    it('should not force values for another application in the same hearing', () => {
      expect(
        getForcedPromptValuesForApplicationTarget(hearing, { applicationId: 'application-1' })
      ).toEqual({});
    });

    it('should not force values on an offence of the application', () => {
      expect(
        getForcedPromptValuesForApplicationTarget(hearing, {
          applicationId: 'bulk-application',
          caseId: 'case-1',
          defendantId: 'defendant-1',
          masterDefendantId: 'master-defendant-1',
          offenceId: 'offence-1'
        })
      ).toEqual({});
    });

    it('should force nothing when there is no hearing', () => {
      expect(
        getForcedPromptValuesForApplicationTarget(undefined, { applicationId: 'bulk-application' })
      ).toEqual({});
    });
  });
});
