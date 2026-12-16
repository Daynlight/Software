import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { SessionService } from '../auth/usos/session.service';
import { User, UserRole } from '../database/users/users.entity';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { clearDatabase } from '../../test/db';

describe('Groups API', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let sessions: SessionService;
  let server: Parameters<typeof request>[0];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();

    dataSource = app.get(DataSource);
    sessions = app.get(SessionService);
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await clearDatabase(dataSource);
  });

  async function createUser(
    usosId: number,
    role: UserRole = UserRole.STUDENT,
  ): Promise<{ user: User; cookie: string }> {
    const user = await dataSource.getRepository(User).save(
      dataSource.getRepository(User).create({
        usos_id: usosId,
        first_name: `Jan${usosId}`,
        last_name: `Kowalski${usosId}`,
        student_number: `S${usosId}`,
        email: `jan${usosId}@example.com`,
        role,
      }),
    );
    const session: UsosSessionUser = {
      id: user.id,
      usos_id: user.usos_id,
      firstName: user.first_name,
      lastName: user.last_name,
      studentNumber: user.student_number,
      email: user.email,
      photoUrl: null,
      role: user.role,
    };
    const token = await sessions.issue(session);

    return { user, cookie: `pri_session=${token}` };
  }

  it('persists and filters ads, scopes invitations and removes ads on joining', async () => {
    const author = await createUser(1);
    const leader = await createUser(2);
    const other = await createUser(3);
    const path = '/student-ads';
    const publish = (skills: string) =>
      request(server).put(path + '/me').set('Cookie', author.cookie)
        .send({ about: 'Szukam zespołu', skills, interests: 'Gry' }).expect(200);
    const create = (cookie: string, name: string) =>
      request(server).post('/groups').set('Cookie', cookie)
        .send({ name, description: 'Opis projektu inżynierskiego' }).expect(201);
    const list = (cookie: string) => request(server).get(path).set('Cookie', cookie);
    const { body: ad } = await publish('Java');
    expect((await publish('C++')).body.id).toBe(ad.id);
    await list(other.cookie).query({ skill: '%' }).expect(200, []);
    const match = await list(other.cookie).query({ search: ' GRY ', skill: 'c++' }).expect(200);
    expect(match.body).toHaveLength(1);
    const { body: group } = await create(leader.cookie, 'Team Alpha');
    const invite = path + '/' + ad.id + '/invitations/' + group.id;
    await request(server).put(invite).set('Cookie', other.cookie).expect(403);
    await request(server).put(invite).set('Cookie', leader.cookie).expect(204);
    await request(server).put(invite).set('Cookie', leader.cookie).expect(204);
    expect((await list(leader.cookie)).body[0].invited).toBe(true);
    expect((await list(other.cookie)).body[0].invitations).toEqual([]);
    expect((await list(author.cookie)).body[0].invitations).toEqual([{groupId: group.id, name:'Team Alpha'}]);
    await request(server).delete(invite).set('Cookie', other.cookie).expect(404);
    await request(server).post(invite + '/accept').set('Cookie', other.cookie).expect(404);
    await request(server).delete(invite).set('Cookie', author.cookie).expect(204);
    expect((await list(author.cookie)).body[0].invitations).toEqual([]);
    await request(server).post(invite + '/accept').set('Cookie', author.cookie).expect(404);
    await request(server).delete(path + '/me').set('Cookie', author.cookie).expect(204);
    await list(other.cookie).expect(200, []);
    await publish('Rust');
    await create(author.cookie, 'Team Beta');
    await list(other.cookie).expect(200, []);
  });

  it('accepts one of two invitations and removes the ad and remaining invitations', async () => {
    const author = await createUser(1);
    const { body: ad } = await request(server).put('/student-ads/me').set('Cookie', author.cookie)
      .send({ about: 'Szukam zespołu', skills: 'SQL' }).expect(200);
    const groups: string[] = [];
    for (const id of [2,3]) {
      const leader = await createUser(id);
      const { body } = await request(server).post('/groups').set('Cookie', leader.cookie)
        .send({ name: 'Team ' + id, description: 'Opis projektu inżynierskiego' }).expect(201);
      groups.push(body.id);
      await request(server).put(`/student-ads/${ad.id}/invitations/${body.id}`)
        .set('Cookie', leader.cookie).expect(204);
    }
    await request(server).post(`/groups/${groups[1]}/join-requests`).set('Cookie', author.cookie).expect(201);
    const accept = () => request(server).post(`/student-ads/${ad.id}/invitations/${groups[0]}/accept`)
      .set('Cookie', author.cookie);
    await accept().expect(204);
    await accept().expect(404);
    expect(await dataSource.query('SELECT group_id, role FROM group_members WHERE user_id=$1',[author.user.id]))
      .toEqual([{ group_id: groups[0], role: 'MEMBER' }]);
    expect(await dataSource.query('SELECT member_count FROM groups WHERE id=$1',[groups[0]]))
      .toEqual([{member_count:2}]);
    expect(await dataSource.query('SELECT status FROM join_requests WHERE user_id=$1',[author.user.id]))
      .toEqual([{status:'CANCELLED'}]);
    expect(await dataSource.query('SELECT * FROM student_ad_invitations')).toEqual([]);
    await request(server).get('/student-ads').set('Cookie', author.cookie).expect(200, []);
  });

  it('rejects unauthenticated access', async () => {
    await request(server).get('/groups').expect(401);
  });

  it('creates a group for a student', async () => {
    const { cookie } = await createUser(1);

    const response = await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({
        name: 'Zespół A',
        description: 'Opis projektu inżynierskiego',
      })
      .expect(201);

    expect(response.body.name).toBe('Zespół A');
    expect(response.body.memberCount).toBe(1);
  });

  it('rejects invalid input and non-students', async () => {
    const { cookie } = await createUser(1);
    const { cookie: otherCookie } = await createUser(2, UserRole.OTHER);

    await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({ name: 'x', description: 'y' })
      .expect(400);

    await request(server)
      .post('/groups')
      .set('Cookie', otherCookie)
      .send({
        name: 'Zespół B',
        description: 'Opis projektu inżynierskiego',
      })
      .expect(403);
  });

  it('searches groups and validates path parameters', async () => {
    const { cookie } = await createUser(1);
    const created = await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({
        name: 'Alpha',
        description: 'Aplikacja webowa',
      })
      .expect(201);

    await request(server)
      .post(`/groups/${created.body.id}/listing`)
      .set('Cookie', cookie)
      .expect(200);

    const response = await request(server)
      .get('/groups?search=alpha&hasFreeSlots=true&sort=name&order=asc')
      .set('Cookie', cookie)
      .expect(200);

    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].name).toBe('Alpha');
    expect(response.body.page).toBe(1);

    await request(server)
      .post('/groups/not-a-uuid/join-requests')
      .set('Cookie', cookie)
      .expect(400);
  });

  it('returns the group roster to a member', async () => {
    const { cookie } = await createUser(1);
    const group = await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({
        name: 'Zespół A',
        description: 'Opis projektu inżynierskiego',
      })
      .expect(201);

    await request(server)
      .get(`/groups/${group.body.id}/members`)
      .set('Cookie', cookie)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toHaveLength(1);
        expect(body[0].role).toBe('LEADER');
      });
  });

  it('updates and leaves a group', async () => {
    const { cookie } = await createUser(1);
    const group = await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({
        name: 'Zespół A',
        description: 'Opis projektu inżynierskiego',
      })
      .expect(201);

    await request(server)
      .patch(`/groups/${group.body.id}`)
      .set('Cookie', cookie)
      .send({ name: 'Nowa nazwa' })
      .expect(200)
      .expect(({ body }) => {
        expect(body.name).toBe('Nowa nazwa');
      });

    await request(server)
      .post(`/groups/${group.body.id}/leave`)
      .set('Cookie', cookie)
      .expect(204);

    await request(server)
      .get('/groups?mine=true')
      .set('Cookie', cookie)
      .expect(200)
      .expect(({ body }) => {
        expect(body.items).toEqual([]);
      });
  });

  it('creates a join request for another student', async () => {
    const { cookie } = await createUser(1);
    const { cookie: applicantCookie } = await createUser(2);
    const group = await request(server)
      .post('/groups')
      .set('Cookie', cookie)
      .send({
        name: 'Zespół A',
        description: 'Opis projektu inżynierskiego',
      })
      .expect(201);

    const response = await request(server)
      .post(`/groups/${group.body.id}/join-requests`)
      .set('Cookie', applicantCookie)
      .expect(201);

    expect(response.body.request.status).toBe('PENDING');
    expect(response.body.warnings).toEqual([]);
  });
});
