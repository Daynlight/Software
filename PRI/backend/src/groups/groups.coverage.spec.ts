import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { User, UserRole } from '../database/users/users.entity';
import { Group } from '../database/groups/groups.entity';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import {
  GroupMember,
  MemberRole,
} from '../database/groups_members/groups_members.entity';
import { JoinRequest } from '../database/join_requests/join-requests.entity';
import { databaseEntities } from '../database/data-source';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { clearDatabase } from '../../test/db';
import { GroupsService } from './groups.service';

describe('GroupsService coverage edge cases', () => {
  let dataSource: DataSource;
  let users: Repository<User>;
  let groups: Repository<Group>;
  let members: Repository<GroupMember>;
  let requests: Repository<JoinRequest>;
  let academicYears: Repository<AcademicYear>;
  let service: GroupsService;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USER ?? process.env.USER,
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_DATABASE ?? 'pri_test',
      entities: databaseEntities,
      synchronize: false,
    });
    await dataSource.initialize();
    users = dataSource.getRepository(User);
    groups = dataSource.getRepository(Group);
    members = dataSource.getRepository(GroupMember);
    requests = dataSource.getRepository(JoinRequest);
    academicYears = dataSource.getRepository(AcademicYear);
  });

  afterAll(async () => dataSource.destroy());

  beforeEach(async () => {
    await clearDatabase(dataSource);
    let year = await academicYears.findOne({ where: {} });
    if (!year) {
      year = await academicYears.save(
        academicYears.create({
          year: '2026/27',
          min_users_in_group: 1,
          max_users_in_group: 6,
          group_creation_starts_at: new Date('2020-01-01T00:00:00.000Z'),
          project_starts_at: new Date('2099-01-01T00:00:00.000Z'),
          defense_registration_starts_at: new Date('2099-04-01T00:00:00.000Z'),
          defense_starts_at: new Date('2099-05-01T00:00:00.000Z'),
          ends_at: null,
          is_active: true,
        }),
      );
    } else {
      await academicYears.update(
        { year: year.year },
        {
          is_active: true,
          min_users_in_group: 1,
          max_users_in_group: 6,
          group_creation_starts_at: new Date('2020-01-01T00:00:00.000Z'),
          project_starts_at: new Date('2099-01-01T00:00:00.000Z'),
          defense_registration_starts_at: new Date('2099-04-01T00:00:00.000Z'),
          defense_starts_at: new Date('2099-05-01T00:00:00.000Z'),
          ends_at: null,
        },
      );
    }
    service = new GroupsService(
      groups,
      members,
      requests,
      academicYears,
      dataSource,
    );
  });

  afterEach(async () => {
    const year = await academicYears.findOne({ where: {} });
    if (year) {
      await academicYears.update(
        { year: year.year },
        {
          is_active: true,
          min_users_in_group: 1,
          max_users_in_group: 6,
          group_creation_starts_at: new Date('2020-01-01T00:00:00.000Z'),
          project_starts_at: new Date('2099-01-01T00:00:00.000Z'),
          defense_registration_starts_at: new Date('2099-04-01T00:00:00.000Z'),
          defense_starts_at: new Date('2099-05-01T00:00:00.000Z'),
          ends_at: null,
        },
      );
    }
  });

  async function user(usosId: number, role = UserRole.STUDENT): Promise<User> {
    return users.save(
      users.create({
        usos_id: usosId,
        first_name: `Jan${usosId}`,
        last_name: `Kowalski${usosId}`,
        student_number: `S${usosId}`,
        email: `jan${usosId}@example.com`,
        role,
      }),
    );
  }

  function session(entity: User): UsosSessionUser {
    return {
      id: entity.id,
      usos_id: entity.usos_id,
      firstName: entity.first_name,
      lastName: entity.last_name,
      studentNumber: entity.student_number,
      email: entity.email,
      photoUrl: null,
      role: entity.role,
    };
  }

  async function createGroup(leader: User, name = 'Zespół'): Promise<Group> {
    const summary = await service.create(session(leader), {
      name,
      description: 'Opis projektu inżynierskiego',
    });
    return groups.findOneByOrFail({ id: summary.id });
  }

  async function addMember(group: Group, member: User): Promise<void> {
    await members.save(
      members.create({
        group_id: group.id,
        user_id: member.id,
        role: MemberRole.MEMBER,
      }),
    );
    await groups.increment({ id: group.id }, 'member_count', 1);
  }

  it('rejects all operations when there is no active academic year', async () => {
    const active = await academicYears.findOneByOrFail({ is_active: true });
    await academicYears.update({ year: active.year }, { is_active: false });
    const leader = await user(1);

    await expect(createGroup(leader)).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.search(session(leader), { page: 1, limit: 10 } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects invalid academic year limits before touching groups', async () => {
    const brokenYears = {
      findOne: jest.fn().mockResolvedValue({
        year: '2026/27',
        min_users_in_group: 3,
        max_users_in_group: 2,
        group_creation_starts_at: new Date('2020-01-01'),
        project_starts_at: new Date('2099-01-01'),
        ends_at: null,
      }),
    };
    const broken = new GroupsService(
      groups,
      members,
      requests,
      brokenYears as never,
      dataSource,
    );
    const leader = await user(1);

    await expect(
      broken.create(session(leader), {
        name: 'Grupa',
        description: 'Opis projektu',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a zero academic maximum', async () => {
    const zeroYears = {
      findOne: jest.fn().mockResolvedValue({
        year: '2026/27',
        min_users_in_group: 0,
        max_users_in_group: 0,
        group_creation_starts_at: new Date('2020-01-01'),
        project_starts_at: new Date('2099-01-01'),
        ends_at: null,
      }),
    };
    const zero = new GroupsService(
      groups,
      members,
      requests,
      zeroYears as never,
      dataSource,
    );
    const leader = await user(1);

    await expect(
      zero.create(session(leader), {
        name: 'Grupa',
        description: 'Opis projektu',
      }),
    ).rejects.toThrow('co najmniej 1');
  });

  it('rejects operations outside group formation windows', async () => {
    const leader = await user(1);
    const year = await academicYears.findOneByOrFail({ is_active: true });

    await academicYears.update(
      { year: year.year },
      {
        group_creation_starts_at: new Date('2099-01-01'),
        project_starts_at: new Date('2100-01-01'),
      },
    );
    await expect(createGroup(leader)).rejects.toThrow(
      'jeszcze się nie rozpoczęło',
    );

    await academicYears.update(
      { year: year.year },
      {
        group_creation_starts_at: new Date('2020-01-01'),
        project_starts_at: new Date('2021-01-01'),
      },
    );
    await expect(createGroup(leader)).rejects.toThrow('zakończył się');

    await academicYears.update(
      { year: year.year },
      {
        group_creation_starts_at: new Date('2020-01-01'),
        project_starts_at: new Date('2099-01-01'),
        ends_at: new Date('2021-01-01'),
      },
    );
    await expect(createGroup(leader)).rejects.toThrow('już się zakończył');
  });

  it('validates every group cap boundary through updateCap', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const active = await academicYears.findOneByOrFail({ is_active: true });
    await academicYears.update(
      { year: active.year },
      { min_users_in_group: 2, max_users_in_group: 6 },
    );

    await expect(
      service.updateCap(session(leader), group.id, {}),
    ).rejects.toThrow('Podaj nowy limit');
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 1.5 }),
    ).rejects.toThrow('całkowitą');
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 0 }),
    ).rejects.toThrow('co najmniej 1');
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 1 }),
    ).rejects.toThrow('minimum roku');
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 99 }),
    ).rejects.toThrow('przekraczać limitu');
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 4 }),
    ).resolves.toMatchObject({ maxMembers: 4 });
    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: null }),
    ).resolves.toMatchObject({ maxMembers: 6 });
  });

  it('rejects a null cap when the group exceeds the academic maximum', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const active = await academicYears.findOneByOrFail({ is_active: true });
    await academicYears.update(
      { year: active.year },
      { min_users_in_group: 1, max_users_in_group: 1 },
    );
    await groups.update({ id: group.id }, { member_count: 2 });

    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: null }),
    ).rejects.toThrow('przekracza maksymalny limit');
  });

  it('builds a warning when the group is below the academic minimum', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const active = await academicYears.findOneByOrFail({ is_active: true });
    await academicYears.update(
      { year: active.year },
      { min_users_in_group: 3, max_users_in_group: 6 },
    );
    const applicant = await user(2);

    const result = await service.requestToJoin(session(applicant), group.id);
    expect(
      result.warnings.some((warning) => warning.code === 'GROUP_IS_LARGE'),
    ).toBe(true);
  });

  it('does not allow a cap below the current member count', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    for (let i = 0; i < 3; i += 1) {
      await addMember(group, await user(100 + i));
    }

    await expect(
      service.updateCap(session(leader), group.id, { maxMembers: 2 }),
    ).rejects.toThrow('aktualna liczba');
  });

  it('rejects updating a missing group and leaving below the minimum', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const second = await user(2);
    await addMember(group, second);
    await addMember(group, await user(3));
    const year = await academicYears.findOneByOrFail({ is_active: true });
    await academicYears.update({ year: year.year }, { min_users_in_group: 3 });

    await expect(
      service.update(session(leader), '00000000-0000-0000-0000-000000000000', {
        name: 'Nowa',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.leave(session(second), group.id)).rejects.toThrow(
      'co najmniej',
    );
  });

  it('returns an assigned promotor in the roster, including a legacy missing user', async () => {
    const leader = await user(1);
    const promotor = await user(2, UserRole.PROMOTOR);
    const group = await createGroup(leader);
    await groups.update({ id: group.id }, { promotor_id: promotor.id });

    const roster = await service.members(session(promotor), group.id);
    expect(roster.some((row) => row.user.id === promotor.id)).toBe(true);

    const manager = Object.create(dataSource.manager);
    manager.count = dataSource.manager.count.bind(dataSource.manager);
    manager.findOne = (entity: unknown, ...args: unknown[]) =>
      entity === User
        ? Promise.resolve(null)
        : dataSource.manager.findOne(entity as never, args[0] as never);
    const fakeDataSource = { manager } as never;
    const fakeService = new GroupsService(
      groups,
      members,
      requests,
      academicYears,
      fakeDataSource,
    );
    const withoutUser = await fakeService.members(session(leader), group.id);
    expect(withoutUser.some((row) => row.user.id === leader.id)).toBe(true);
  });

  it('does not duplicate a promotor who is already a member', async () => {
    const leader = await user(1);
    const promotor = await user(2, UserRole.PROMOTOR);
    const group = await createGroup(leader);
    await addMember(group, promotor);
    await groups.update({ id: group.id }, { promotor_id: promotor.id });

    await expect(
      service.members(session(leader), group.id),
    ).resolves.toHaveLength(2);
  });

  it('marks an assigned promotor group as a member group in search', async () => {
    const leader = await user(1);
    const promotor = await user(2, UserRole.PROMOTOR);
    const group = await createGroup(leader);
    await groups.update({ id: group.id }, { promotor_id: promotor.id });

    const result = await service.search(session(promotor), {
      page: 1,
      limit: 10,
      sort: 'name',
      order: 'asc',
    } as never);

    expect(result.items[0].isMember).toBe(true);
  });

  it('rejects accepting requests for a missing group', async () => {
    const leader = await user(1);
    await createGroup(leader);

    await expect(
      service.accept(
        session(leader),
        '00000000-0000-0000-0000-000000000000',
        '00000000-0000-0000-0000-000000000001',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('handles a group disappearing inside update and accept transactions', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const transaction = jest.fn(async (callback: (manager: never) => unknown) =>
      callback({
        getRepository: () => ({
          createQueryBuilder: () => ({
            setLock: () => ({ where: () => ({ getOne: async () => null }) }),
          }),
        }),
      } as never),
    );
    const fakeService = new GroupsService(
      groups,
      members,
      requests,
      academicYears,
      { transaction } as never,
    );

    await expect(
      fakeService.update(session(leader), group.id, { name: 'Nowa' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      fakeService.accept(
        session(leader),
        group.id,
        '00000000-0000-0000-0000-000000000001',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects accept and reject when the target user no longer exists', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const request = {
      id: '00000000-0000-0000-0000-000000000001',
      group_id: group.id,
      promotor_id: leader.id,
      user_id: '00000000-0000-0000-0000-000000000002',
      status: 'PENDING',
    };
    const requestQuery = {
      setLock: () => ({
        where: () => ({ andWhere: () => ({ getOne: async () => request }) }),
      }),
      // accept uses only where().getOne while reject uses where().andWhere().getOne
    };
    const builder = {
      setLock: () => ({
        where: () => ({
          getOne: async () => request,
          andWhere: () => ({ getOne: async () => request }),
        }),
      }),
    };
    void requestQuery;
    const manager = {
      getRepository: () => ({ createQueryBuilder: () => builder }),
      findOne: jest.fn(async (entity: unknown) => {
        if (entity === Group) {
          return {
            id: group.id,
            member_count: 1,
            max_members: null,
            promotor_id: null,
          };
        }
        if (entity === User) return null;
        return null;
      }),
      create: (_entity: unknown, data: unknown) => data,
      save: async (first: unknown, second?: unknown) => second ?? first,
      update: async () => undefined,
      createQueryBuilder: () => ({
        delete: () => ({
          from: () => ({
            where: () => ({
              andWhere: () => ({
                andWhere: () => ({ execute: async () => ({ affected: 0 }) }),
              }),
            }),
          }),
        }),
      }),
    };
    const fakeService = new GroupsService(
      groups,
      members,
      requests,
      academicYears,
      {
        transaction: async (callback: (m: never) => unknown) =>
          callback(manager as never),
      } as never,
    );

    await expect(
      fakeService.accept(session(leader), group.id, request.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    request.status = 'PENDING';
    await expect(
      fakeService.reject(session(leader), group.id, request.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('uses default warning limits and fallback leader/group dates', async () => {
    const leader = await user(1);
    const group = await createGroup(leader);
    const active = await academicYears.findOneByOrFail({ is_active: true });
    const limits = {
      minUsers: active.min_users_in_group,
      maxUsers: active.max_users_in_group,
      academicYear: active,
    };
    const warnings = (
      service as never as {
        buildRequestWarnings: (
          count: number,
          limits: {
            minUsers: number;
            maxUsers: number;
            academicYear: AcademicYear;
          },
        ) => unknown[];
      }
    ).buildRequestWarnings(0, limits);
    expect(warnings.length).toBeGreaterThan(0);

    const updateManager = {
      getRepository: () => ({
        createQueryBuilder: () => ({
          setLock: () => ({ where: () => ({ getOne: async () => group }) }),
        }),
      }),
      findOne: async () => null,
      save: async (value: unknown) => value,
    };
    const updateService = new GroupsService(
      groups,
      members,
      requests,
      academicYears,
      {
        transaction: async (cb: (m: never) => unknown) =>
          cb(updateManager as never),
      } as never,
    );
    await expect(
      updateService.update(session(leader), group.id, { name: 'Nowa' }),
    ).resolves.toMatchObject({ leader: { id: leader.id } });

    const promotor = await user(2, UserRole.PROMOTOR);
    await groups.update({ id: group.id }, { promotor_id: promotor.id });
    const fakeGroups = {
      findOne: async () => ({
        ...group,
        promotor_id: promotor.id,
        updated_at: null,
      }),
    } as never;
    const dateService = new GroupsService(
      fakeGroups,
      members,
      requests,
      academicYears,
      dataSource,
    );
    const roster = await dateService.members(session(leader), group.id);
    expect(roster.some((row) => row.user.id === promotor.id)).toBe(true);
  });

  it('rethrows check violations and swallows other errors', () => {
    const check = new QueryFailedError('q', [], {
      code: '23514',
    } as never);
    expect(() =>
      (
        service as never as {
          rethrowCheckViolation: (error: unknown, message: string) => void;
        }
      ).rethrowCheckViolation(check, 'zły limit'),
    ).toThrow(BadRequestException);
    expect(() =>
      (
        service as never as {
          rethrowCheckViolation: (error: unknown, message: string) => void;
        }
      ).rethrowCheckViolation(new Error('other'), 'x'),
    ).not.toThrow();
  });
});
