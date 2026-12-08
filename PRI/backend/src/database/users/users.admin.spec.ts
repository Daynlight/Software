import { NotFoundException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { clearDatabase } from '../../../test/db';
import { User, UserRole } from './users.entity';
import { UsersService } from './users.service';

describe('UsersService admin role management', () => {
  let dataSource: DataSource;
  let service: UsersService;
  let repository: Repository<User>;

  beforeAll(async () => {
    dataSource = new DataSource({
      ...AppDataSource.options,
      migrationsRun: false,
    });
    await dataSource.initialize();
    repository = dataSource.getRepository(User);
    service = new UsersService(repository);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    await clearDatabase(dataSource);
  });

  async function addUser(
    usosId: number,
    role: UserRole,
    studentNumber: string | null = 'S1',
  ): Promise<User> {
    return repository.save(
      repository.create({
        usos_id: usosId,
        first_name: `Jan${usosId}`,
        last_name: 'Kowalski',
        student_number: studentNumber,
        email: `jan${usosId}@example.com`,
        role,
      }),
    );
  }

  it('searches users by text, role and pagination', async () => {
    await addUser(1, UserRole.STUDENT);
    await addUser(2, UserRole.OTHER, null);

    const all = await service.searchForAdmin({ page: 1, limit: 10 });
    const search = await service.searchForAdmin({ search: 'jan2' });
    const role = await service.searchForAdmin({
      role: UserRole.OTHER,
      page: 1,
      limit: 1,
    });

    expect(all.total).toBe(2);
    expect(search.items).toHaveLength(1);
    expect(search.items[0].usosId).toBe(2);
    expect(role.items[0].role).toBe(UserRole.OTHER);
  });

  it('grants and revokes individual promotor roles', async () => {
    const student = await addUser(1, UserRole.STUDENT);
    const other = await addUser(2, UserRole.OTHER, null);

    const granted = await service.setPromotor(student.id, true);
    expect(granted.role).toBe(UserRole.PROMOTOR);
    expect(granted.previousRole).toBe(UserRole.STUDENT);

    const revoked = await service.setPromotor(student.id, false);
    expect(revoked.role).toBe(UserRole.STUDENT);

    await service.setPromotor(other.id, true);
    const revokedOther = await service.setPromotor(other.id, false);
    expect(revokedOther.role).toBe(UserRole.OTHER);
  });

  it('does nothing when the requested role state already applies', async () => {
    const student = await addUser(1, UserRole.STUDENT);
    await service.setPromotor(student.id, false);

    const promoted = await addUser(2, UserRole.PROMOTOR);
    await service.setPromotor(promoted.id, true);

    expect((await repository.findOneByOrFail({ id: promoted.id })).role).toBe(
      UserRole.PROMOTOR,
    );
  });

  it('rejects unknown individual and bulk users', async () => {
    await expect(
      service.setPromotor('00000000-0000-0000-0000-000000000000', true),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.setPromotorForMany(
        ['00000000-0000-0000-0000-000000000000'],
        true,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('grants and revokes roles in bulk', async () => {
    const first = await addUser(1, UserRole.STUDENT);
    const second = await addUser(2, UserRole.OTHER, null);

    const granted = await service.setPromotorForMany([first.id, second.id], true);
    expect(granted.map((user) => user.role)).toEqual([
      UserRole.PROMOTOR,
      UserRole.PROMOTOR,
    ]);

    const revoked = await service.setPromotorForMany(
      [first.id, second.id],
      false,
    );
    expect(revoked.map((user) => user.role)).toEqual([
      UserRole.STUDENT,
      UserRole.OTHER,
    ]);
  });

  it('does not overwrite a promotor role during the USOS login', async () => {
    const student = await addUser(1, UserRole.STUDENT);
    await service.setPromotor(student.id, true);

    const result = await service.upsertFromUsos({
      usosId: 1,
      firstName: 'Anna',
      lastName: 'Nowak',
      studentNumber: 'S1',
      email: 'anna@example.com',
      role: UserRole.STUDENT,
    });

    expect(result.role).toBe(UserRole.PROMOTOR);
  });
});
