import { TestBed } from '@angular/core/testing';
import { CppHttp } from '@cpp/core';
import { of } from 'rxjs';
import { AttendanceTypeEnum } from '../../../core';
import { BatchSubmission, BatchSubmitted } from '../../model';
import { BulkResultEnforcementService } from '../bulk-result-enforcement.service';

describe('BulkResultEnforcementService', () => {
  let service: BulkResultEnforcementService;
  let query: jest.Mock;
  let command: jest.Mock;

  beforeEach(() => {
    query = jest.fn().mockReturnValue(of({}));
    command = jest.fn().mockReturnValue(of({}));

    TestBed.configureTestingModule({
      providers: [
        BulkResultEnforcementService,
        { provide: CppHttp, useValue: { query, command, commandSync: jest.fn() } }
      ],
      teardown: { destroyAfterEach: false }
    });

    service = TestBed.inject(BulkResultEnforcementService);
  });

  describe('getHearings', () => {
    it('should query the hearings endpoint with the required filters', () => {
      service
        .getHearings({ courtCentre: { oucode: 'B01CX' } as never, hearingDate: '2026-12-14' })
        .subscribe();

      const args = query.mock.calls[0][0];
      expect(args.url).toBe('/bulkresulting/hearings');
      expect(args.requestType).toBe('application/json');
      expect(args.params.get('ouCode')).toBe('B01CX');
      expect(args.params.get('hearingDate')).toBe('2026-12-14');
    });
  });

  describe('getConfig', () => {
    it('should query the config endpoint', () => {
      service.getConfig().subscribe();

      expect(query).toHaveBeenCalledWith({
        url: '/bulkresulting/config',
        requestType: 'application/json'
      });
    });
  });

  describe('submitBatch', () => {
    const body: BatchSubmission = {
      bulkId: 'bulk-1',
      courtCentreId: 'court-centre-1',
      hearingDate: '2026-12-14',
      hearingIds: ['hearing-1'],
      template: [],
      attendanceType: AttendanceTypeEnum.NOT_PRESENT
    };

    it('should POST the batch to the batches endpoint as a command', () => {
      service.submitBatch(body).subscribe();

      expect(command).toHaveBeenCalledWith({
        url: '/bulkresulting/batches',
        requestType: 'application/json',
        body
      });
    });

    it('should return the response from the command', () => {
      const response: BatchSubmitted = { bulkId: 'bulk-1', takenCount: 1, notTakenHearingIds: [] };
      command.mockReturnValue(of(response));

      let received: unknown;
      service.submitBatch(body).subscribe(value => (received = value));

      expect(received).toEqual(response);
    });
  });
});
