import { AdminRequestsController } from './admin_requests.controller';
import { AdminRequestsService } from './admin_requests.service';

describe('AdminRequestsController', () => {
  const service = {
    create: jest.fn(),
    listForUser: jest.fn(),
    listAll: jest.fn(),
    accept: jest.fn(),
    reject: jest.fn(),
  };
  const controller = new AdminRequestsController(
    service as unknown as AdminRequestsService,
  );
  const user = { id: 'user-1' } as never;

  beforeEach(() => jest.resetAllMocks());

  it('delegates every request operation', async () => {
    service.create.mockResolvedValue({ id: 'request-1' });
    service.listForUser.mockResolvedValue([]);
    service.listAll.mockResolvedValue([]);
    service.accept.mockResolvedValue({ id: 'request-1' });
    service.reject.mockResolvedValue({ id: 'request-1' });

    await expect(controller.create(user, { text: 'x' })).resolves.toEqual({
      id: 'request-1',
    });
    await expect(controller.myRequests(user)).resolves.toEqual([]);
    await expect(controller.list({ limit: 10 })).resolves.toEqual([]);
    await expect(
      controller.accept('request-1', { adminNote: 'ok' }),
    ).resolves.toEqual({
      id: 'request-1',
    });
    await expect(controller.reject('request-1')).resolves.toEqual({
      id: 'request-1',
    });

    expect(service.create).toHaveBeenCalledWith(user, { text: 'x' });
    expect(service.listForUser).toHaveBeenCalledWith(user);
    expect(service.listAll).toHaveBeenCalledWith({ limit: 10 });
    expect(service.accept).toHaveBeenCalledWith('request-1', {
      adminNote: 'ok',
    });
    expect(service.reject).toHaveBeenCalledWith('request-1', undefined);
  });
});
