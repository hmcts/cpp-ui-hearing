import { TestBed } from '@angular/core/testing';
import { HttpParams } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { OrganisationUnit } from '@cpp/reference-data';
import { of } from 'rxjs';
import { BulkResultingService } from '../bulk-resulting.service';
import { BulkResultingHearingsResponse } from '../../model';

describe('BulkResultingService', () => {
  let service: BulkResultingService;
  let query: jest.Mock;

  const response: BulkResultingHearingsResponse = {
    page: 2,
    pageSize: 100,
    totalPages: 2,
    totalMatched: 101,
    displayedCount: 1,
    inFlightCount: 5,
    groups: [
      {
        hearingDate: '2024-08-13',
        courtRoomId: 'room-1',
        courtRoomName: 'Courtroom 1',
        hearings: [
          {
            hearingId: 'h1',
            businessType: 'ENF',
            failedToShare: true,
            organisationName: 'ACME Ltd',
            defendantName: 'ACME Ltd (C)',
            offenceTitles: ['Offence'],
            cases: []
          }
        ]
      }
    ]
  };

  beforeEach(() => {
    query = jest.fn().mockReturnValue(of(response));
    TestBed.configureTestingModule({
      providers: [BulkResultingService, { provide: CppHttp, useValue: { query } }]
    });
    service = TestBed.inject(BulkResultingService);
  });

  it('should send the filters as query parameters to /bulkresulting/hearings', done => {
    service
      .getHearings({
        courtCentre: { oucode: 'B01LY00' } as OrganisationUnit,
        courtRoomId: 'room-1',
        hearingDate: '2024-08-13',
        businessType: 'ENF',
        courtSession: 'AM',
        pageNumber: 2
      })
      .subscribe(() => {
        const [{ url, requestType, params }] = query.mock.calls[0];
        const httpParams = params as HttpParams;
        expect(url).toBe('/bulkresulting/hearings');
        expect(requestType).toBe('application/json');
        expect(httpParams.get('ouCode')).toBe('B01LY00');
        expect(httpParams.get('courtRoomId')).toBe('room-1');
        expect(httpParams.get('hearingDate')).toBe('2024-08-13');
        expect(httpParams.get('businessType')).toBe('ENF');
        expect(httpParams.get('session')).toBe('AM');
        expect(httpParams.get('page')).toBe('2');
        done();
      });
  });

  it('should leave the optional filters out when they are not set', done => {
    service
      .getHearings({
        courtCentre: { oucode: 'B01LY00' } as OrganisationUnit,
        hearingDate: '2024-08-13'
      })
      .subscribe(() => {
        const params = query.mock.calls[0][0].params as HttpParams;
        expect(params.keys()).toEqual(['ouCode', 'hearingDate']);
        done();
      });
  });

  it('should map the 0.2.0 response into hearings and counts', done => {
    service.getHearings({ hearingDate: '2024-08-13' }).subscribe(result => {
      expect(result.totalMatched).toBe(101);
      expect(result.displayedCount).toBe(1);
      expect(result.inFlightCount).toBe(5);
      expect(result.hearings).toEqual([
        expect.objectContaining({
          id: 'h1',
          failedToShare: true,
          defendantName: 'ACME Ltd',
          isOrganisation: true,
          courtRoomName: 'Courtroom 1'
        })
      ]);
      done();
    });
  });

  it('should read the batch size from /bulkresulting/config', done => {
    query.mockReturnValue(of({ maxBatchSize: 80 }));

    service.getConfig().subscribe(config => {
      const [{ url, requestType }] = query.mock.calls[0];
      expect(url).toBe('/bulkresulting/config');
      expect(requestType).toBe('application/json');
      expect(config).toEqual({ maxBatchSize: 80 });
      done();
    });
  });

  it('should read the bulk results for the hearing date from reference data, filtered by group', done => {
    query.mockReturnValue(
      of({
        resultDefinitions: [
          {
            id: '1',
            shortCode: 'WDN',
            label: 'Warrant withdrawn',
            resultDefinitionGroup: 'Enforcement, BulkResulting'
          },
          {
            id: '2',
            shortCode: 'AECB',
            label: 'Adjournment',
            resultDefinitionGroup: 'Enforcement,BulkResulting'
          },
          {
            id: '3',
            shortCode: 'AEC',
            label: 'Adjournment (enforcement case)',
            resultDefinitionGroup: 'Enforcement'
          },
          {
            id: '4',
            shortCode: 'ACNOTE',
            label: 'Accounts note',
            resultDefinitionGroup: 'bulkresulting'
          }
        ]
      })
    );

    service.getResultDefinitions('2024-08-13').subscribe(resultDefinitions => {
      const [{ url, requestType, params }] = query.mock.calls[0];
      expect(url).toBe('/referencedata-query-api/query/api/rest/referencedata/result-definitions');
      expect(requestType).toBe('application/vnd.referencedata.query-result-definitions+json');
      expect((params as HttpParams).get('on')).toBe('2024-08-13');
      expect((params as HttpParams).get('resultDefinitionGroup')).toBe('BulkResulting');
      expect(resultDefinitions).toEqual([
        { id: '4', shortCode: 'ACNOTE', label: 'Accounts note' },
        { id: '1', shortCode: 'WDN', label: 'Warrant withdrawn' }
      ]);
      done();
    });
  });
});
