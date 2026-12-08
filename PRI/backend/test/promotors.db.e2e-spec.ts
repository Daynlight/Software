import {
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as request from 'supertest';
import { AppDataSource } from '../src/database/data-source';
import { SessionGuard } from '../src/auth/usos/session.guard';
import { Group } from '../src/database/groups/groups.entity';
import { PromotorRequest } from '../src/database/promotor-request/promotor-request.entity';
import { UsersService } from '../src/database/users/users.service';
import { PromotorsController } from '../src/promotors/promotors.controller';
import { PromotorsService } from '../src/promotors/promotors.service';

// Minimalny E2E testujący NestJS -> realny PromotorsService -> PostgreSQL.
// Wykorzystuje pustą bazę _test po migracjach. Nie tworzy fixture użytkowników.
describe('Promotors API (real PostgreSQL DB smoke E2E)', () => {
  const actorId = 'd40a389c-6ba7-4a51-a9e1-9efb2e60d249';
  const groupId = 'c6cf3932-c480-4cfd-b179-42f834732c27';
  const promotorId = 'd40a389c-6ba7-4a51-a9e1-9efb2e60d249';
  const requestId = 'a645df0c-4180-42bf-97bd-42d919644bc2';
  let app: INestApplication;

  beforeAll(async () => {
    const actualDb = AppDataSource.options.database;
    if (
      !process.env.DB_DATABASE ||
      !/(^|_)test$/.test(process.env.DB_DATABASE) ||
      actualDb !== process.env.DB_DATABASE
    ) {
      throw new Error('Tests may run ONLY on a separate _test database.');
    }

    const usersStub = {
      findPromotors: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...AppDataSource.options,
          synchronize: false,
          migrationsRun: false,
        }),
        TypeOrmModule.forFeature([PromotorRequest, Group]),
      ],
      controllers: [PromotorsController],
      providers: [
        PromotorsService,
        { provide: UsersService, useValue: usersStub },
      ],
    })
      .overrideGuard(SessionGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest();
          const id = req.headers['x-test-user'];
          if (typeof id !== 'string' || !id) throw new UnauthorizedException();
          req.user = { id };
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

  afterAll(async () => {
    await app?.close();
  });

  it('GET /promotors/requests: odczyt z pustej bazy -> []', async () => {
    await request(app.getHttpServer())
      .get('/promotors/requests')
      .set('x-test-user', actorId)
      .expect(200, []);
  });

  it('GET /promotors/groups/:id/requests: brak grupy w DB -> 404', async () => {
    await request(app.getHttpServer())
      .get(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', actorId)
      .expect(404);
  });

  it('POST /promotors/groups/:id/requests: brak grupy w DB -> 404', async () => {
    await request(app.getHttpServer())
      .post(`/promotors/groups/${groupId}/requests`)
      .set('x-test-user', actorId)
      .send({ promotorId })
      .expect(404);
  });

  it('POST /promotors/requests/:id/accept: brak zgłoszenia w DB -> 404', async () => {
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/accept`)
      .set('x-test-user', actorId)
      .expect(404);
  });

  it('POST /promotors/requests/:id/reject: brak zgłoszenia w DB -> 404', async () => {
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/reject`)
      .set('x-test-user', actorId)
      .send({ message: 'Brak miejsc' })
      .expect(404);
  });

  it('POST /promotors/requests/:id/cancel: brak zgłoszenia w DB -> 404', async () => {
    await request(app.getHttpServer())
      .post(`/promotors/requests/${requestId}/cancel`)
      .set('x-test-user', actorId)
      .expect(404);
  });
});
