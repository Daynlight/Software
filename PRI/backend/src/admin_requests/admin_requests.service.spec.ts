import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AdminRequestStatus } from '../database/admin/requests.entity';
import { AdminRequestsService } from './admin_requests.service';

const user = { id: 'user-1' } as never;
const request = {
  id: 'request-1',
  userId: 'user-1',
  text: 'Prośba',
  status: AdminRequestStatus.PENDING,
  adminNote: null,
  reviewedById: null,
  reviewedAt: null,
};

function setup() {
  const repo = {
    create: jest.fn((data: unknown) => data),
    save: jest.fn((data: unknown) => data),
    find: jest.fn(),
    manager: {
      transaction: jest.fn(async (cb: (manager: unknown) => unknown) =>
        cb({ getRepository: () => txRepo }),
      ),
    },
  } as any;
  const txRepo = {
    findOne: jest.fn(),
    save: jest.fn((data: unknown) => data),
  };
  return { service: new AdminRequestsService(repo), repo, txRepo };
}

describe('AdminRequestsService', () => {
  it('creates a trimmed request', async () => {
    const { service, repo } = setup();
    repo.save.mockResolvedValue({ ...request });

    const result = await service.create(user, { text: '  Prośba  ' });

    expect(repo.create).toHaveBeenCalledWith({
      userId: 'user-1',
      text: 'Prośba',
      status: AdminRequestStatus.PENDING,
    });
    expect(result).toEqual(request);
  });

  it('rejects blank request text', async () => {
    const { service } = setup();

    await expect(service.create(user, { text: '   ' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('lists requests for a user', async () => {
    const { service, repo } = setup();
    repo.find.mockResolvedValue([request]);

    await expect(service.listForUser(user)).resolves.toEqual([request]);
    expect(repo.find).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      order: { createdAt: 'DESC' },
    });
  });

  it('lists all requests with defaults and clamps paging', async () => {
    const { service, repo } = setup();
    repo.find.mockResolvedValue([request]);

    await service.listAll();
    expect(repo.find).toHaveBeenLastCalledWith({
      where: {},
      order: { createdAt: 'DESC' },
      take: 50,
      skip: 0,
    });

    await service.listAll({
      status: AdminRequestStatus.PENDING,
      limit: 0,
      offset: -2,
    });
    expect(repo.find).toHaveBeenLastCalledWith({
      where: { status: AdminRequestStatus.PENDING },
      order: { createdAt: 'DESC' },
      take: 1,
      skip: 0,
    });

    await service.listAll({ limit: 500, offset: 10 });
    expect(repo.find).toHaveBeenLastCalledWith({
      where: {},
      order: { createdAt: 'DESC' },
      take: 100,
      skip: 10,
    });
  });

  it('accepts and rejects a pending request', async () => {
    const { service, txRepo } = setup();
    txRepo.findOne.mockResolvedValue({
      ...request,
      status: AdminRequestStatus.PENDING,
    });
    txRepo.save.mockImplementation(async (value: unknown) => value);

    const accepted = await service.accept(
      'request-1',
      { adminNote: ' OK ' },
      'admin-1',
    );
    expect(accepted.status).toBe(AdminRequestStatus.APPROVED);
    expect(accepted.adminNote).toBe('OK');
    expect(accepted.reviewedById).toBe('admin-1');

    txRepo.findOne.mockResolvedValue({
      ...request,
      status: AdminRequestStatus.PENDING,
    });
    const rejected = await service.reject('request-1');
    expect(rejected.status).toBe(AdminRequestStatus.REJECTED);
    expect(rejected.adminNote).toBeNull();
    expect(rejected.reviewedById).toBeNull();
  });

  it('clears the admin note when it is blank', async () => {
    const { service, txRepo } = setup();
    txRepo.findOne.mockResolvedValue({
      ...request,
      status: AdminRequestStatus.PENDING,
    });
    txRepo.save.mockImplementation(async (value: unknown) => value);

    const result = await service.accept(
      'request-1',
      { adminNote: '   ' },
      null,
    );

    expect(result.adminNote).toBeNull();
    expect(result.reviewedById).toBeNull();
  });

  it('rejects missing and already reviewed requests', async () => {
    const { service, txRepo } = setup();
    txRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.accept('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    txRepo.findOne.mockResolvedValue({
      ...request,
      status: AdminRequestStatus.APPROVED,
    });
    await expect(service.accept('request-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
