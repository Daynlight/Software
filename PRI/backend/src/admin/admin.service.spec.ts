import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AdminsService } from './admin.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const hashMock = bcrypt.hash as jest.MockedFunction<typeof bcrypt.hash>;
const compareMock = bcrypt.compare as jest.MockedFunction<
  typeof bcrypt.compare
>;

const admin = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Admin',
  password: 'hash',
  isActive: true,
  created_at: new Date(),
  updated_at: new Date(),
};

function setup() {
  const query = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const repo = {
    findOne: jest.fn(),
    create: jest.fn((data: unknown) => data),
    save: jest.fn((data: unknown) => data),
    delete: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(() => query),
    find: jest.fn(),
  } as any;
  return { service: new AdminsService(repo as never), repo, query };
}

beforeEach(() => {
  jest.resetAllMocks();
  hashMock.mockResolvedValue('hash' as never);
});

describe('AdminsService', () => {
  it('creates a normalized admin and removes the password', async () => {
    const { service, repo } = setup();
    repo.findOne.mockResolvedValue(null);
    repo.save.mockResolvedValue({ ...admin, email: 'admin@example.com' });

    const result = await service.create(
      ' Admin@Example.com ',
      'Password123!',
      'Admin',
    );

    expect(repo.create).toHaveBeenCalledWith({
      email: 'admin@example.com',
      name: 'Admin',
      password: 'hash',
    });
    expect(result).not.toHaveProperty('password');
  });

  it('rejects duplicate email', async () => {
    const { service, repo } = setup();
    repo.findOne.mockResolvedValue(admin);

    await expect(
      service.create('admin@example.com', 'Password123!'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('removes an existing admin and rejects an unknown one', async () => {
    const { service, repo } = setup();
    repo.delete
      .mockResolvedValueOnce({ affected: 1 })
      .mockResolvedValueOnce({ affected: 0 });

    await expect(service.remove('admin-1')).resolves.toBeUndefined();
    await expect(service.remove('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('changes a password after validating the current one', async () => {
    const { service, query, repo } = setup();
    query.getOne.mockResolvedValue(admin);
    compareMock.mockResolvedValue(true);
    hashMock.mockResolvedValue('new-hash' as never);

    await service.changePassword('admin-1', 'old-pass', 'new-pass');

    expect(repo.update).toHaveBeenCalledWith('admin-1', {
      password: 'new-hash',
    });
  });

  it('rejects a missing admin, wrong password and unchanged password', async () => {
    const { service, query } = setup();
    query.getOne.mockResolvedValueOnce(null);
    await expect(service.changePassword('id', 'a', 'b')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    query.getOne.mockResolvedValue(admin);
    compareMock.mockResolvedValue(false);
    await expect(service.changePassword('id', 'a', 'b')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    compareMock.mockResolvedValue(true);
    await expect(
      service.changePassword('id', 'same', 'same'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates activity and supports lookups', async () => {
    const { service, repo, query } = setup();
    repo.findOne.mockResolvedValue(admin);
    repo.find.mockResolvedValue([admin]);
    repo.update.mockResolvedValue({ affected: 1 });
    query.getOne.mockResolvedValue(admin);

    await service.setActive('admin-1', false);
    await expect(service.findById('admin-1')).resolves.toBe(admin);
    await expect(
      service.findByEmailWithPassword(' ADMIN@example.com '),
    ).resolves.toBe(admin);
    await expect(service.findAll()).resolves.toEqual([admin]);
    expect(repo.update).toHaveBeenCalledWith('admin-1', { isActive: false });
    expect(query.where).toHaveBeenCalledWith('a.email = :email', {
      email: 'admin@example.com',
    });
  });
});
