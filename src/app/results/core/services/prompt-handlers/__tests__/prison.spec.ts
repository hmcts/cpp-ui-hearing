import { TestBed } from '@angular/core/testing';
import { cold } from 'jasmine-marbles';
import { of } from 'rxjs';
import { HearingDetail, HearingService } from '../../../../../core';
import { NameAddressPromptChoice, PromptChoice } from '../../../../results.interfaces';
import {
  BLANK_PROMPT_VALUE,
  CreateResultPromptsForOffenceOptions
} from '../../reusable-info.service';
import { PrisonPromptHandler } from '../prison';

describe('PrisonPromptHandler', () => {
  let promptHandler: PrisonPromptHandler;
  let getLatestHearing: jest.Mock;

  const prisonPromptChoice = {
    code: 'prison-code',
    promptRef: 'prison',
    label: 'Prison',
    type: 'NAMEADDRESS',
    addressType: 'Organisation',
    required: true,
    children: [
      { promptRef: 'prisonOrganisationName', partName: 'OrganisationName', type: 'TXT' },
      { promptRef: 'prisonEmailAddress1', partName: 'EmailAddress1', type: 'TXT' }
    ],
    nameAddressList: [
      {
        label: 'HMP/YOI Eastwood Park',
        addressParts: {
          OrganisationName: 'HMP/YOI Eastwood Park',
          EmailAddress1: 'Custody.Eastwoodpark@justice.gov.uk'
        }
      }
    ]
  } as unknown as NameAddressPromptChoice;

  const hearingWith = (prison?: string) =>
    ({
      id: 'hearingId',
      prosecutionCases: [
        {
          id: 'case1',
          defendants: [
            {
              id: 'D1',
              prosecutionCaseId: 'case1',
              masterDefendantId: 'MD1',
              personDefendant: prison
                ? { custodialEstablishment: { id: prison, name: prison, custody: 'Prison' } }
                : {}
            }
          ]
        }
      ]
    } as unknown as HearingDetail);

  const offenceTarget = {
    hearingId: 'hearingId',
    orderedDate: '2020-01-01',
    caseId: 'case1',
    defendantId: 'D1',
    masterDefendantId: 'MD1',
    offenceId: 'O1'
  } as unknown as CreateResultPromptsForOffenceOptions;

  const valueFor = (options = offenceTarget) => promptHandler.getValue(options, prisonPromptChoice);

  beforeEach(() => {
    getLatestHearing = jest.fn(() => of(hearingWith('HMP/YOI Eastwood Park')));
    TestBed.configureTestingModule({
      providers: [PrisonPromptHandler, { provide: HearingService, useValue: { getLatestHearing } }],
      teardown: { destroyAfterEach: false }
    });
    promptHandler = TestBed.inject(PrisonPromptHandler);
  });

  it('should pre-fill its values', () => {
    expect(promptHandler.prefill).toBe(true);
  });

  it('should handle the NAMEADDRESS prison prompt only', () => {
    expect(promptHandler.isEqual(prisonPromptChoice)).toBe(true);
    expect(promptHandler.isEqual({ promptRef: 'prison', type: 'TXT' } as PromptChoice)).toBe(false);
    expect(promptHandler.isEqual({ promptRef: 'other', type: 'NAMEADDRESS' } as PromptChoice)).toBe(
      false
    );
  });

  it("should give the prison, with its emails, from the defendant's custodial establishment", () => {
    expect(valueFor()).toBeObservable(
      cold('(a|)', {
        a: {
          prisonOrganisationName: 'HMP/YOI Eastwood Park',
          prisonEmailAddress1: 'Custody.Eastwoodpark@justice.gov.uk'
        }
      })
    );
    expect(getLatestHearing).toHaveBeenCalledWith('hearingId');
  });

  it('should give no value without an establishment, so the prison of the session applies', () => {
    getLatestHearing.mockReturnValue(of(hearingWith()));

    expect(valueFor()).toBeObservable(cold('(a|)', { a: undefined }));
  });

  it('should leave the prison blank when the hearing cannot be read', () => {
    getLatestHearing.mockReturnValue(of(undefined));

    expect(valueFor()).toBeObservable(cold('(a|)', { a: BLANK_PROMPT_VALUE }));
  });

  it('should leave the prison blank when the establishment is not a single entry in the prison list', () => {
    getLatestHearing.mockReturnValue(of(hearingWith('HMP X')));

    expect(valueFor()).toBeObservable(cold('(a|)', { a: BLANK_PROMPT_VALUE }));
  });

  it('should give no value for a result against the application itself, without reading the hearing', () => {
    expect(
      valueFor({
        hearingId: 'hearingId',
        orderedDate: '2020-01-01',
        applicationId: 'app1'
      } as unknown as CreateResultPromptsForOffenceOptions)
    ).toBeObservable(cold('(a|)', { a: undefined }));
    expect(getLatestHearing).not.toHaveBeenCalled();
  });
});
