import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SessionService } from '../auth/usos/session.service';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import { Group } from '../database/groups/groups.entity';
import { GroupMember } from '../database/groups_members/groups_members.entity';
import { JoinRequest } from '../database/join_requests/join-requests.entity';
import { UserRole } from '../database/users/users.entity';
import { GroupsService } from './groups.service';
import { StudentAdsController } from './student-ads.controller';
import { StudentAdsService } from './student-ads.service';

describe('Student ads HTTP', () => {
  let app: INestApplication;
  let server: Parameters<typeof request>[0];
  const viewer = { id: 'student', role: UserRole.STUDENT };
  const cookie = 'pri_session=test';
  const ad = '08b56ffc-7d38-409b-b11e-de2470626f99';
  const group = 'a44cda5d-c03c-433a-942b-38411ec17ded';
  const path = '/student-ads';
  const invite = () =>
    request(server)
      .put(path + '/' + ad + '/invitations/' + group)
      .set('Cookie', cookie);
  const put = (body: object) =>
    request(server)
      .put(path + '/me')
      .set('Cookie', cookie)
      .send(body);
  const input = { about: 'Szukam grupy', skills: 'C++' };
  const repo = { findOne: jest.fn() };
  const builder = {
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const manager = {
    save: jest.fn(),
    update: jest.fn(),
    query: jest.fn(),
    findOne: jest.fn(),
    existsBy: jest.fn(),
    getRepository: () => ({ createQueryBuilder: () => builder }),
  };
  const db = {
    transaction: (fn: (m: typeof manager) => unknown) => fn(manager),
    query: jest.fn(),
  };
  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [StudentAdsController],
      providers: [
        StudentAdsService,
        GroupsService,
        { provide: SessionService, useValue: { verify: () => viewer } },
        { provide: DataSource, useValue: db },
        ...[AcademicYear, Group, GroupMember, JoinRequest].map((entity) => ({
          provide: getRepositoryToken(entity),
          useValue: repo,
        })),
      ],
    }).compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();
    server = app.getHttpServer();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    repo.findOne.mockResolvedValue({
      min_users_in_group: 1,
      max_users_in_group: 6,
      group_creation_starts_at: new Date(0),
      project_starts_at: new Date('2099-01-01'),
    });
    manager.findOne.mockResolvedValue({ first_name: 'Jan', last_name: 'Kot' });
    manager.existsBy.mockResolvedValue(false);
    manager.query.mockResolvedValue([{ id: ad }]);
    builder.getOne.mockResolvedValue({ member_count: 2 });
  });
  it('requires a session', () => request(server).get(path).expect(401));

  const invitation = path + '/' + ad + '/invitations/' + group;
  const accept = () => request(server).post(invitation + '/accept').set('Cookie', cookie);
  it('only removes invitations owned by the session user', async () => {
    db.query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ad_id: ad }]);
    await request(server).delete(invitation).set('Cookie', cookie).expect(404);
    await request(server).delete(invitation).set('Cookie', cookie).expect(204);
    expect(db.query).toHaveBeenLastCalledWith(expect.any(String), [viewer.id, ad, group]);
  });
  it('checks availability again when accepting', async () => {
    builder.getOne.mockResolvedValueOnce({ member_count: 6 });
    await accept().expect(409);
    builder.getOne.mockResolvedValueOnce({ promotor_id: 'p' });
    await accept().expect(409);
    manager.query.mockResolvedValueOnce([]);
    await accept().expect(404);
    manager.query.mockResolvedValueOnce([{}]).mockResolvedValueOnce([]);
    await accept().expect(409);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('adds one member and cancels pending requests', async () => {
    await accept().expect(204);
    expect(manager.save).toHaveBeenCalledWith({ member_count: 3 });
    expect(manager.update).toHaveBeenCalledWith(expect.anything(),
      { user_id: viewer.id, status: 'PENDING' },
      expect.objectContaining({ status: 'CANCELLED' }));
  });
  it('passes literal filters and viewer to the query', async () => {
    db.query.mockResolvedValue([]);
    await request(server).get(path).set('Cookie', cookie).expect(200, []);
    expect(db.query).toHaveBeenCalledWith(expect.any(String), [
      viewer.id,
      '',
      '',
    ]);
    await request(server)
      .get(path)
      .query({ search: ' Jan ', skill: ' %_ ' })
      .set('Cookie', cookie)
      .expect(200, []);
    expect(db.query).toHaveBeenLastCalledWith(expect.any(String), [
      viewer.id,
      'Jan',
      '%_',
    ]);
  });
  it('uses the session identity and trims fields', async () => {
    await put({
      ...input,
      skills: ' C++ ',
      userId: 'fake',
      firstName: 'Fake',
    }).expect(200, {
      ...input,
      interests: '',
      id: ad,
      userId: viewer.id,
      firstName: 'Jan',
      lastName: 'Kot',
    });
    expect(manager.query).toHaveBeenCalledWith(expect.any(String), [
      viewer.id,
      input.about,
      input.skills,
      '',
    ]);
  });
  it.each([
    { about: ' 123456789 ' },
    { skills: ' ' },
    { skills: 23 },
    { about: 'a'.repeat(1001) },
    { skills: 'a'.repeat(301) },
    { interests: 'a'.repeat(301) },
  ])('rejects invalid input %#', async (patch) => {
    await put({ ...input, ...patch }).expect(400);
    expect(manager.query).not.toHaveBeenCalled();
  });
  it('rejects non-students and members', async () => {
    manager.findOne.mockResolvedValueOnce(null);
    await put(input).expect(403);
    manager.existsBy.mockResolvedValueOnce(true);
    await put(input).expect(409);
  });
  it('withdraws only the session ad', async () => {
    await request(server)
      .delete(path + '/me')
      .set('Cookie', cookie)
      .expect(204);
    expect(db.query).toHaveBeenCalledWith(expect.any(String), [viewer.id]);
  });
  it('requires leadership and a free slot in an unlocked group', async () => {
    manager.findOne.mockResolvedValueOnce(null);
    await invite().expect(403);
    builder.getOne.mockResolvedValueOnce({ member_count: 2, max_members: 2 });
    await invite().expect(409);
    builder.getOne.mockResolvedValueOnce({ member_count: 6, max_members: 8 });
    await invite().expect(409);
    builder.getOne.mockResolvedValueOnce({ promotor_id: 'p' });
    await invite().expect(409);
    expect(manager.query).not.toHaveBeenCalled();
  });
  it('rejects missing ads', async () => {
    manager.query.mockResolvedValueOnce([]);
    await invite().expect(404);
  });
  it('sends an invitation', async () => {
    await invite().expect(204);
    expect(manager.query).toHaveBeenLastCalledWith(expect.any(String), [
      ad,
      group,
    ]);
  });
});
