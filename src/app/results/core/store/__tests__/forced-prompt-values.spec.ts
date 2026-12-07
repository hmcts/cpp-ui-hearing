import { CourtApplication } from '../../../../core/model/court-application';
import {
  getForcedPromptValues,
  isBulkCivilApplicationHearing,
  PERSONAL_SERVICE_PROMPT_REF,
  ResultsState,
  SERVED_BY_PROSECUTOR_PROMPT_REF
} from '..';

const buildApplication = (
  overrides: Partial<CourtApplication> & { isExParte?: boolean } = {}
): Partial<CourtApplication> => {
  const { isExParte, ...rest } = overrides;
  return {
    id: 'app-1',
    applicationReference: 'ref-1',
    courtApplicationCases: [
      {
        prosecutionCaseId: 'case-1',
        offences: [{ id: 'offence-1', civilOffence: { isExParte: !!isExParte } }]
      }
    ],
    ...rest
  } as Partial<CourtApplication>;
};

const buildState = (courtApplications: Partial<CourtApplication>[] | null): ResultsState =>
  ({
    hearings: {
      current: {
        hearing: courtApplications === null ? null : { id: 'hearing-1', courtApplications }
      }
    },
    results: {}
  } as unknown as ResultsState);

const bulk = (extra: Partial<CourtApplication> & { isExParte?: boolean } = {}) =>
  buildApplication({
    isGroupCaseApplication: true,
    courtCivilApplication: { isCivil: true },
    ...extra
  });

describe('isBulkCivilApplicationHearing selector', () => {
  it('is false when there is no hearing', () => {
    expect(isBulkCivilApplicationHearing(buildState(null))).toBe(false);
  });

  it('is false when the hearing has no applications', () => {
    expect(isBulkCivilApplicationHearing(buildState([]))).toBe(false);
  });

  it('is false for a single civil application', () => {
    expect(
      isBulkCivilApplicationHearing(
        buildState([buildApplication({ courtCivilApplication: { isCivil: true } })])
      )
    ).toBe(false);
  });

  it('is false for a group application that is not civil (criminal)', () => {
    expect(
      isBulkCivilApplicationHearing(
        buildState([buildApplication({ isGroupCaseApplication: true })])
      )
    ).toBe(false);
  });

  it('is true for a group civil application', () => {
    expect(isBulkCivilApplicationHearing(buildState([bulk()]))).toBe(true);
  });

  it('is true when one of several applications is a group civil application', () => {
    expect(
      isBulkCivilApplicationHearing(buildState([buildApplication(), bulk({ id: 'app-2' })]))
    ).toBe(true);
  });
});

describe('getForcedPromptValues selector', () => {
  it('forces nothing for a criminal or single civil application', () => {
    expect(getForcedPromptValues(buildState([buildApplication()]))).toEqual({});
  });

  it('forces nothing when there is no hearing', () => {
    expect(getForcedPromptValues(buildState(null))).toEqual({});
  });

  it('forces served by a Prosecutor = Yes for an ex-parte civil case (CAD-1266)', () => {
    expect(getForcedPromptValues(buildState([buildApplication({ isExParte: true })]))).toEqual({
      [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
    });
  });

  it('forces personal service = No and served by a Prosecutor = Yes for a bulk civil summons (CAD-1276)', () => {
    expect(getForcedPromptValues(buildState([bulk()]))).toEqual({
      [PERSONAL_SERVICE_PROMPT_REF]: false,
      [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
    });
  });

  it('applies the bulk values when a bulk application also has an ex-parte offence', () => {
    expect(getForcedPromptValues(buildState([bulk({ isExParte: true })]))).toEqual({
      [PERSONAL_SERVICE_PROMPT_REF]: false,
      [SERVED_BY_PROSECUTOR_PROMPT_REF]: true
    });
  });

  it('uses the real reference-data prompt refs read by progression SummonsHelper', () => {
    expect(PERSONAL_SERVICE_PROMPT_REF).toBe('tHISSUMMONSISFORPERSONALSERVICE');
    expect(SERVED_BY_PROSECUTOR_PROMPT_REF).toBe('thisSummonsWillBeServedByAProsecutor');
  });
});
