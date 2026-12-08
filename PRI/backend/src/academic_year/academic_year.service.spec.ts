import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AcademicYear } from '../database/academic_year/academic_year.entity';
import {
  AcademicYearService,
  CreateAcademicYearInput,
} from './academic_year.service';

const base: CreateAcademicYearInput = {
  year: '2026/27',
  min_users_in_group: 2,
  max_users_in_group: 6,
  group_creation_starts_at: '2026-09-01T00:00:00.000Z',
  project_starts_at: '2026-10-01T00:00:00.000Z',
  defense_registration_starts_at: '2027-04-01T00:00:00.000Z',
  defense_starts_at: '2027-05-01T00:00:00.000Z',
  ends_at: '2027-09-30T23:59:59.000Z',
  is_active: false,
};

function stored(overrides: Partial<AcademicYear> = {}): AcademicYear {
  return {
    year: '2026/27',
    min_users_in_group: 2,
    max_users_in_group: 6,
    group_creation_starts_at: new Date('2026-09-01T00:00:00.000Z'),
    project_starts_at: new Date('2026-10-01T00:00:00.000Z'),
    defense_registration_starts_at: new Date('2027-04-01T00:00:00.000Z'),
    defense_starts_at: new Date('2027-05-01T00:00:00.000Z'),
    ends_at: new Date('2027-09-30T23:59:59.000Z'),
    is_active: false,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  };
}

function setup() {
  const execute = jest.fn().mockResolvedValue(undefined);
  const updateQuery = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    execute,
  };
  const txRepo = {
    createQueryBuilder: jest.fn(() => updateQuery),
    create: jest.fn((data: unknown) => data),
    save: jest.fn((data: unknown) => data),
    merge: jest.fn((target: object, data: object) =>
      Object.assign(target, data),
    ),
  };
  const repository = {
    findOne: jest.fn(),
    manager: {
      transaction: jest.fn(async (cb: (manager: unknown) => unknown) =>
        cb({ getRepository: () => txRepo }),
      ),
    },
  };
  const service = new AcademicYearService(repository as never);
  return { service, repository, txRepo, updateQuery, execute };
}

describe('AcademicYearService', () => {
  it('creates an inactive year without an end date', async () => {
    const { service, repository, txRepo, updateQuery } = setup();
    repository.findOne.mockResolvedValue(null);

    const result = await service.create({
      ...base,
      ends_at: null,
      is_active: false,
    });

    expect(result).toMatchObject({
      year: '2026/27',
      ends_at: null,
      is_active: false,
    });
    expect(updateQuery.execute).not.toHaveBeenCalled();
    expect(txRepo.create).toHaveBeenCalled();
  });

  it('defaults is_active to false when it is omitted', async () => {
    const { service, repository } = setup();
    repository.findOne.mockResolvedValue(null);
    const { is_active: _ignored, ...withoutActive } = base;
    void _ignored;

    const result = await service.create(withoutActive);

    expect(result).toMatchObject({ is_active: false });
  });

  it('creates an active year and deactivates other years', async () => {
    const { service, repository, updateQuery, execute } = setup();
    repository.findOne.mockResolvedValue(null);

    await service.create({ ...base, ends_at: undefined, is_active: true });

    expect(updateQuery.set).toHaveBeenCalledWith({ is_active: false });
    expect(execute).toHaveBeenCalled();
  });

  it('rejects a duplicate year', async () => {
    const { service, repository } = setup();
    repository.findOne.mockResolvedValue(stored());

    await expect(service.create(base)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it.each([
    [{ min_users_in_group: 0 }, 'min_users_in_group'],
    [{ max_users_in_group: 1 }, 'max_users_in_group'],
    [{ group_creation_starts_at: 'nope' }, 'dates'],
    [{ project_starts_at: '2026-08-01' }, 'chronological'],
    [{ defense_registration_starts_at: '2027-06-01' }, 'chronological'],
    [{ defense_starts_at: '2027-03-01' }, 'chronological'],
    [{ ends_at: '2027-04-30' }, 'chronological'],
  ])('validates %o', async (override, message) => {
    const { service, repository } = setup();
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.create({ ...base, ...override } as CreateAcademicYearInput),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.create({ ...base, ...override } as CreateAcademicYearInput),
    ).rejects.toThrow(message);
  });

  it('updates using current values when no fields are provided', async () => {
    const { service, repository, txRepo, updateQuery } = setup();
    const current = stored();
    repository.findOne.mockResolvedValue(current);
    txRepo.save.mockImplementation(async (value: unknown) => value);

    const result = await service.update('2026/27', {});

    expect(result).toBe(current);
    expect(updateQuery.execute).not.toHaveBeenCalled();
    expect(txRepo.merge).toHaveBeenCalledWith(
      current,
      expect.objectContaining({
        min_users_in_group: 2,
        max_users_in_group: 6,
        is_active: false,
      }),
    );
  });

  it('updates every provided field and clears the end date', async () => {
    const { service, repository, txRepo, updateQuery, execute } = setup();
    const current = stored();
    repository.findOne.mockResolvedValue(current);
    txRepo.save.mockImplementation(async (value: unknown) => value);

    const result = await service.update('2026/27', {
      min_users_in_group: 3,
      max_users_in_group: 5,
      group_creation_starts_at: '2026-09-02T00:00:00.000Z',
      project_starts_at: '2026-10-02T00:00:00.000Z',
      defense_registration_starts_at: '2027-04-02T00:00:00.000Z',
      defense_starts_at: '2027-05-02T00:00:00.000Z',
      ends_at: null,
      is_active: true,
    });

    expect(result.min_users_in_group).toBe(3);
    expect(result.ends_at).toBeNull();
    expect(result.is_active).toBe(true);
    expect(execute).toHaveBeenCalled();
  });

  it('updates with a new end date', async () => {
    const { service, repository, txRepo } = setup();
    repository.findOne.mockResolvedValue(stored());
    txRepo.save.mockImplementation(async (value: unknown) => value);

    const result = await service.update('2026/27', {
      ends_at: new Date('2027-10-01T00:00:00.000Z'),
    });

    expect(result.ends_at).toEqual(new Date('2027-10-01T00:00:00.000Z'));
  });

  it('gets a year or throws when missing', async () => {
    const { service, repository } = setup();
    repository.findOne
      .mockResolvedValueOnce(stored())
      .mockResolvedValueOnce(null);

    await expect(service.get('2026/27')).resolves.toMatchObject({
      year: '2026/27',
    });
    await expect(service.get('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects invalid updated dates', async () => {
    const { service, repository } = setup();
    repository.findOne.mockResolvedValue(stored());

    await expect(
      service.update('2026/27', { project_starts_at: 'not-a-date' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
