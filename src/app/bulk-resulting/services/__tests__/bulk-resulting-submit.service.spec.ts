import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { CppHttp } from '@cpp/core';
import { of } from 'rxjs';
import { BulkResultingService } from '../bulk-resulting.service';
import { BatchSubmission } from '../../model';
import { AttendanceTypeEnum } from '../../../core/model/defendants-attendance';

describe('BulkResultingService.submitBatch', () => {
  let service: BulkResultingService;
  let command: jest.Mock;

  const submission: BatchSubmission = {
    bulkId: '0f9b2b1e-6a43-4c55-9b1c-6f2f3d9a1b11',
    courtCentreId: 'f8254db1-1683-483e-afb3-b87fde5a0a23',
    hearingDate: '2024-08-13',
    hearingIds: ['h1', 'h2'],
    template: [],
    attendanceType: AttendanceTypeEnum.NOT_PRESENT
  };

  const batchSubmitted = {
    bulkId: submission.bulkId,
    takenCount: 1,
    notTakenHearingIds: ['h2']
  };

  beforeEach(() => {
    // the command answers with the response, its body as text
    command = jest.fn().mockReturnValue(of({ status: 202, body: JSON.stringify(batchSubmitted) }));
    TestBed.configureTestingModule({
      providers: [BulkResultingService, { provide: CppHttp, useValue: { command } }]
    });
    service = TestBed.inject(BulkResultingService);
  });

  it('should post the batch as JSON to /bulkresulting/batches and parse the answer', done => {
    service.submitBatch(submission).subscribe(result => {
      const [{ url, requestType, body }] = command.mock.calls[0];
      expect(url).toBe('/bulkresulting/batches');
      expect(requestType).toBe('application/json');
      expect(body).toBe(submission);
      expect(result).toEqual(batchSubmitted);
      done();
    });
  });

  it('should error when the answer cannot be read', done => {
    command.mockReturnValue(of({ status: 202, body: 'not json' }));
    service.submitBatch(submission).subscribe({
      next: () => done(new Error('expected an error')),
      error: (error: unknown) => {
        expect(error).toBeInstanceOf(SyntaxError);
        done();
      }
    });
  });

  it('should send a new client correlation id with each submission', done => {
    service.submitBatch(submission).subscribe(() => {
      service.submitBatch(submission).subscribe(() => {
        const first = (command.mock.calls[0][0].headers as HttpHeaders).get(
          'CPPCLIENTCORRELATIONID'
        );
        const second = (command.mock.calls[1][0].headers as HttpHeaders).get(
          'CPPCLIENTCORRELATIONID'
        );
        expect(first).toMatch(/^[0-9a-f-]{36}$/);
        expect(second).toMatch(/^[0-9a-f-]{36}$/);
        expect(first).not.toBe(second);
        done();
      });
    });
  });
});
