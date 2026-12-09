import { StudentType, UserRole } from './users.entity';
import { UsersService } from './users.service';
import { IsNull } from 'typeorm';

const storedUser = {
  id: 'user-1',
  usos_id: 123,
  first_name: 'Jan',
  last_name: 'Kowalski',
  student_number: 'S123',
  email: 'jan@example.com',
  role: UserRole.STUDENT,
};

function createService() {
  const queryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };
  const repository = {
    findOne: jest.fn(),
    create: jest.fn((data: unknown) => data),
    save: jest.fn((data: unknown) => data),
    update: jest.fn(),
    createQueryBuilder: jest.fn().mockReturnValue(queryBuilder),
  };

  return {
    service: new UsersService(repository as never),
    repository,
    queryBuilder,
  };
}

describe('UsersService', () => {
  it('finds users by id and USOS id', async () => {
    const { service, repository } = createService();
    repository.findOne.mockResolvedValue(storedUser);

    await expect(service.findById('user-1')).resolves.toEqual(storedUser);
    await expect(service.findByUsosId(123)).resolves.toEqual(storedUser);
    expect(repository.findOne).toHaveBeenNthCalledWith(1, {
      where: { id: 'user-1' },
    });
    expect(repository.findOne).toHaveBeenNthCalledWith(2, {
      where: { usos_id: 123 },
    });
  });

  it('creates a user on first login', async () => {
    const { service, repository } = createService();
    repository.findOne.mockResolvedValue(null);

    const result = await service.upsertFromUsos({
      usosId: 123,
      firstName: 'Jan',
      lastName: 'Kowalski',
      studentNumber: 'S123',
      email: 'jan@example.com',
      role: UserRole.STUDENT,
    });

    expect(result).toEqual({
      usos_id: 123,
      first_name: 'Jan',
      last_name: 'Kowalski',
      student_number: 'S123',
      email: 'jan@example.com',
      role: UserRole.STUDENT,
    });
    expect(repository.create).toHaveBeenCalledWith(result);
    expect(repository.save).toHaveBeenCalledWith(result);
  });

  it('updates an existing user on subsequent login', async () => {
    const { service, repository } = createService();
    repository.findOne.mockResolvedValue({ ...storedUser });
    repository.save.mockImplementation(async (data: unknown) => data);

    const result = await service.upsertFromUsos({
      usosId: 123,
      firstName: 'Jan',
      lastName: 'Nowak',
      studentNumber: 'S999',
      email: 'nowy@example.com',
      role: UserRole.STUDENT,
    });

    expect(result.last_name).toBe('Nowak');
    expect(result.student_number).toBe('S999');
    expect(result.email).toBe('nowy@example.com');
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: storedUser.id, last_name: 'Nowak' }),
    );
  });

  it('only lists promotors with remaining project capacity', async () => {
    const { service, repository, queryBuilder } = createService();
    queryBuilder.getMany.mockResolvedValue([]);

    await service.findPromotors();

    expect(repository.createQueryBuilder).toHaveBeenCalledWith('user');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'user.max_projects > (SELECT COUNT(*) FROM groups project WHERE project.promotor_id = user.id)',
    );
  });

  it('updates the stored promotor project limit', async () => {
    const { service, repository } = createService();
    const user = { ...storedUser, max_projects: 0 };
    repository.findOne.mockResolvedValue(user);
    repository.save.mockImplementation(async (record: unknown) => record);

    await expect(service.updateMaxProjects('user-1', 2)).resolves.toEqual({
      ...user,
      max_projects: 2,
    });
    expect(repository.save).toHaveBeenCalledWith({
      ...user,
      max_projects: 2,
    });
  });

  it('returns null when updating a missing promotor limit', async () => {
    const { service, repository } = createService();
    repository.findOne.mockResolvedValue(null);

    await expect(service.updateMaxProjects('missing', 2)).resolves.toBeNull();
  });

  it('sets the student type only while the student has no choice saved', async () => {
    const { service, repository } = createService();
    repository.update.mockResolvedValue({ affected: 1 });

    await expect(
      service.setStudentTypeIfUnset('user-1', StudentType.ZAOCZNY),
    ).resolves.toBe(true);
    expect(repository.update).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'user-1',
        role: UserRole.STUDENT,
        student_type: IsNull(),
      }),
      { student_type: StudentType.ZAOCZNY },
    );
  });

  it('reports when the student type was already chosen', async () => {
    const { service, repository } = createService();
    repository.update.mockResolvedValue({ affected: 0 });

    await expect(
      service.setStudentTypeIfUnset('user-1', StudentType.DZIENNY),
    ).resolves.toBe(false);
  });
});
