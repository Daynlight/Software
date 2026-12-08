import { DataSource } from 'typeorm';
import { AppDataSource } from '../src/database/data-source';
import { User, UserRole } from '../src/database/users/users.entity';
import { UsersService } from '../src/database/users/users.service';
import { clearDatabase } from './db';

describe('Admin user role assignment (real PostgreSQL)', () => {
  let dataSource: DataSource;
  let service: UsersService;
  let users: User[];

  beforeAll(async () => {
    dataSource = new DataSource({
      ...AppDataSource.options,
      migrationsRun: false,
    });
    await dataSource.initialize();
    service = new UsersService(dataSource.getRepository(User));
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    await clearDatabase(dataSource);
    users = await dataSource.getRepository(User).save([
      dataSource.getRepository(User).create({
        usos_id: 30001,
        first_name: 'Anna',
        last_name: 'Nowak',
        student_number: 'S1',
        email: 'anna@example.com',
        role: UserRole.STUDENT,
      }),
      dataSource.getRepository(User).create({
        usos_id: 30002,
        first_name: 'Piotr',
        last_name: 'Wiśniewski',
        student_number: null,
        email: 'piotr@example.com',
        role: UserRole.OTHER,
      }),
    ]);
  });

  it('searches and filters users for the admin panel', async () => {
    const byName = await service.searchForAdmin({ search: 'anna' });
    const byRole = await service.searchForAdmin({
      role: UserRole.OTHER,
      page: 1,
      limit: 10,
    });

    expect(byName.total).toBe(1);
    expect(byName.items[0].usosId).toBe(30001);
    expect(byRole.total).toBe(1);
    expect(byRole.items[0].role).toBe(UserRole.OTHER);
  });

  it('grants and revokes a promotor role with the previous role restored', async () => {
    const granted = await service.setPromotor(users[0].id, true);
    expect(granted.role).toBe(UserRole.PROMOTOR);
    expect(granted.previousRole).toBe(UserRole.STUDENT);

    const revoked = await service.setPromotor(users[0].id, false);
    expect(revoked.role).toBe(UserRole.STUDENT);
    expect(revoked.previousRole).toBeNull();

    await service.setPromotor(users[1].id, true);
    const otherRevoked = await service.setPromotor(users[1].id, false);
    expect(otherRevoked.role).toBe(UserRole.OTHER);
  });

  it('assigns and removes the role in bulk', async () => {
    const granted = await service.setPromotorForMany(
      users.map((user) => user.id),
      true,
    );
    expect(granted.every((user) => user.role === UserRole.PROMOTOR)).toBe(true);

    const revoked = await service.setPromotorForMany(
      users.map((user) => user.id),
      false,
    );
    expect(revoked.map((user) => user.role)).toEqual([
      UserRole.STUDENT,
      UserRole.OTHER,
    ]);
  });

  it('keeps the admin grant when the user logs in through USOS', async () => {
    await service.setPromotor(users[0].id, true);

    const afterLogin = await service.upsertFromUsos({
      usosId: 30001,
      firstName: 'Anna',
      lastName: 'Nowak',
      studentNumber: 'S1',
      email: 'anna@example.com',
      role: UserRole.STUDENT,
    });

    expect(afterLogin.role).toBe(UserRole.PROMOTOR);
  });
});
