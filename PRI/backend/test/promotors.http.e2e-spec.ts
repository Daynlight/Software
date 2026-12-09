import {
  BadRequestException,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { SessionGuard } from '../src/auth/usos/session.guard';
import { PromotorRequestStatus } from '../src/database/promotor-request/promotor-request.entity';
import { PromotorsController } from '../src/promotors/promotors.controller';
import { PromotorsService } from '../src/promotors/promotors.service';

// E2E warstwy HTTP: prawdziwy routing NestJS, parametry, DTO i statusy HTTP.
// SessionGuard i serwis są zastąpione mockami; nie testuje to zapisu do DB.
describe('Promotors API (HTTP E2E with mocked service)', () => {
  const leaderId = '891c522e-ad24-49ba-8030-bc9f768119f6';
  const promotorId = 'd40a389c-6ba7-4a51-a9e1-9efb2e60d249';
  const groupId = 'c6cf3932-c480-4cfd-b179-42f834732c27';
  const requestId = 'a645df0c-4180-42bf-97bd-42d919644bc2';

  const serviceMock = {
    list: jest.fn(),
    listGroupRequests: jest.fn(),
    listPromotorRequests: jest.fn(),
    createRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    cancelRequest: jest.fn(),
  };

  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PromotorsController],
      providers: [{ provide: PromotorsService, useValue: serviceMock }],
    })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest();
          const actor = req.headers['x-test-user'];
          if (typeof actor !== 'string' || !actor) {
            throw new UnauthorizedException('Brak sesji testowej');
          }
          // CurrentUser w standardowym wariancie NestJS pobiera request.user.
          req.user = { id: actor };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /promotors: search oraz JSON 200', async () => {
    serviceMock.list.mockResolvedValue([{ id: promotorId, firstName: 'Anna' }]);
    const res = await request(app.getHttpServer())
      .get('/promotors?search=Anna')
      .set('x-test-user', leaderId)
      .expect(200);
    expect(res.body).toEqual([{ id: promotorId, firstName: 'Anna' }]);
    expect(serviceMock.list).toHaveBeenCalledWith('Anna');
  });

  it('brak sesji: 401', async () => {
    await request(app.getHttpServer()).get('/promotors').expect(401);
    expect(serviceMock.list).not.toHaveBeenCalled();
  });

  it('GET /promotors/requests: zgłoszenia i filtrowanie statusem', async () => {
    serviceMock.listPromotorRequests.mockResolvedValue([{ id: requestId }]);
    const res = await request(app.getHttpServer())
      .get(`/promotors/requests?status=${PromotorRequestStatus.PENDING}`)
      .set('x-test-user', promotorId)
      .expect(200);
    expect(res.body).toEqual([{ id: requestId }]);
    expect(serviceMock.listPromotorRequests).toHaveBeenCalledWith(
      promotorId,
      PromotorRequestStatus.PENDING,
    );
  });

  it('GET /promotors/requests: nieprawidłowy status -> 400', async () => {
    await request(app.getHttpServer())
      .get('/promotors/requests?status=INVALID_STATUS')
      .set('x-test-user', promotorId)
      .expect(400);
    expect(serviceMock.listPromotorRequests).not.toHaveBeenCalled();
  });

  it('GET /promotors/groups/:groupId/requests: lista zgłoszeń grupy', async () => {
    serviceMock.listGroupRequests.mockResolvedValue([{ id: requestId }]);
    await request(app.getHttpServer())
      .get(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', leaderId)
      .expect(200, [{ id: requestId }]);
    expect(serviceMock.listGroupRequests).toHaveBeenCalledWith(groupId);
  });

  it('GET /promotors/groups/:groupId/requests: błędne UUID -> 400', async () => {
    await request(app.getHttpServer())
      .get('/promotors/groups/not-a-uuid/requests')
      .set('x-test-user', leaderId)
      .expect(400);
    expect(serviceMock.listGroupRequests).not.toHaveBeenCalled();
  });

  it('POST /promotors/groups/:groupId/requests: poprawny JSON -> 201', async () => {
    serviceMock.createRequest.mockResolvedValue({
      id: requestId,
      groupId,
      promotorId,
      status: PromotorRequestStatus.PENDING,
    });
    const res = await request(app.getHttpServer())
      .post(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', leaderId)
      .send({ promotorId })
      .expect(201);
    expect(res.body.status).toBe(PromotorRequestStatus.PENDING);
    expect(serviceMock.createRequest).toHaveBeenCalledWith(
      groupId,
      promotorId,
      leaderId,
    );
  });

  it('POST /promotors/groups/:groupId/requests: błędny promotorId -> 400', async () => {
    await request(app.getHttpServer())
      .post(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', leaderId)
      .send({ promotorId: 'niepoprawne-id' })
      .expect(400);
    expect(serviceMock.createRequest).not.toHaveBeenCalled();
  });

  it('POST /promotors/groups/:groupId/requests: nie-lider -> 403', async () => {
    serviceMock.createRequest.mockRejectedValue(new ForbiddenException());
    await request(app.getHttpServer())
      .post(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', leaderId)
      .send({ promotorId })
      .expect(403);
  });

  it('POST /promotors/groups/:groupId/requests: duplikat -> 409', async () => {
    serviceMock.createRequest.mockRejectedValue(new ConflictException());
    await request(app.getHttpServer())
      .post(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', leaderId)
      .send({ promotorId })
      .expect(409);
  });

  it('POST /promotors/requests/:id/accept: akceptacja -> 200', async () => {
    serviceMock.acceptRequest.mockResolvedValue({
      id: requestId,
      status: PromotorRequestStatus.ACCEPTED,
    });
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/accept`)
      .set('x-test-user', promotorId)
      .expect(200, { id: requestId, status: PromotorRequestStatus.ACCEPTED });
    expect(serviceMock.acceptRequest).toHaveBeenCalledWith(
      requestId,
      promotorId,
      undefined,
    );
  });

  it('POST /promotors/requests/:id/accept: obcy promotor -> 403', async () => {
    serviceMock.acceptRequest.mockRejectedValue(new ForbiddenException());
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/accept`)
      .set('x-test-user', leaderId)
      .expect(403);
  });

  it('POST /promotors/requests/:id/reject: uzasadnienie -> 200', async () => {
    serviceMock.rejectRequest.mockResolvedValue({
      id: requestId,
      status: PromotorRequestStatus.REJECTED,
      message: 'Brak miejsc',
    });
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/reject`)
      .set('x-test-user', promotorId)
      .send({ message: 'Brak miejsc' })
      .expect(200);
    expect(serviceMock.rejectRequest).toHaveBeenCalledWith(
      requestId,
      promotorId,
      'Brak miejsc',
    );
  });

  it('POST /promotors/requests/:id/reject: brak uzasadnienia -> 400', async () => {
    serviceMock.rejectRequest.mockRejectedValue(new BadRequestException());
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/reject`)
      .set('x-test-user', promotorId)
      .send({ message: '' })
      .expect(400);
  });

  it('POST /promotors/requests/:id/cancel: anulowanie -> 200', async () => {
    serviceMock.cancelRequest.mockResolvedValue({
      cancelled: true,
      id: requestId,
    });
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/cancel`)
      .set('x-test-user', leaderId)
      .expect(200, { cancelled: true, id: requestId });
    expect(serviceMock.cancelRequest).toHaveBeenCalledWith(requestId, leaderId);
  });

  it('POST /promotors/requests/:id/cancel: nieistniejące -> 404', async () => {
    serviceMock.cancelRequest.mockRejectedValue(new NotFoundException());
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/cancel`)
      .set('x-test-user', leaderId)
      .expect(404);
  });
});
