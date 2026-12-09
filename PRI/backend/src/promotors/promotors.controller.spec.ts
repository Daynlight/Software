import { PromotorRequestStatus } from '../database/promotor-request/promotor-request.entity';
import { UsosSessionUser } from '../auth/usos/auth.types';
import {
  CreatePromotorRequestDto,
  PromotorsController,
  RejectPromotorRequestDto,
} from './promotors.controller';
import { PromotorsService } from './promotors.service';

describe('PromotorsController', () => {
  const user = { id: 'logged-in-user-id' } as UsosSessionUser;
  const groupId = 'c6cf3932-c480-4cfd-b179-42f834732c27';
  const promotorId = 'd40a389c-6ba7-4a51-a9e1-9efb2e60d249';
  const requestId = 'a645df0c-4180-42bf-97bd-42d919644bc2';

  const serviceMock = {
    list: jest.fn(),
    getCapacity: jest.fn(),
    updateCapacity: jest.fn(),
    listPromotorRequests: jest.fn(),
    listGroupRequests: jest.fn(),
    createRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    cancelRequest: jest.fn(),
  };

  let controller: PromotorsController;

  beforeEach(() => {
    jest.resetAllMocks();
    controller = new PromotorsController(
      serviceMock as unknown as PromotorsService,
    );
  });

  it('GET /promotors przekazuje fraze wyszukiwania i zwraca liste', async () => {
    const result = [{ id: promotorId, firstName: 'Anna', lastName: 'Nowak' }];
    serviceMock.list.mockResolvedValue(result);

    await expect(controller.list('Anna')).resolves.toEqual(result);
    expect(serviceMock.list).toHaveBeenCalledWith('Anna');
  });

  it('GET /promotors dziala bez parametru search', async () => {
    serviceMock.list.mockResolvedValue([]);

    await expect(controller.list()).resolves.toEqual([]);
    expect(serviceMock.list).toHaveBeenCalledWith(undefined);
  });

  it('GET /promotors/me/capacity pobiera limit promotora', async () => {
    const result = { maxProjects: 2, acceptedProjects: 1 };
    serviceMock.getCapacity.mockResolvedValue(result);

    await expect(controller.getMyCapacity(user)).resolves.toEqual(result);
    expect(serviceMock.getCapacity).toHaveBeenCalledWith(user.id);
  });

  it('PATCH /promotors/me/capacity aktualizuje limit promotora', async () => {
    const dto = { maxProjects: 2 };
    const result = { maxProjects: 2, acceptedProjects: 1 };
    serviceMock.updateCapacity.mockResolvedValue(result);

    await expect(controller.updateMyCapacity(user, dto)).resolves.toEqual(
      result,
    );
    expect(serviceMock.updateCapacity).toHaveBeenCalledWith(user.id, 2);
  });

  it('GET /promotors/requests pobiera zgloszenia aktualnego promotora', async () => {
    serviceMock.listPromotorRequests.mockResolvedValue([]);

    await controller.listPromotorRequests(user);

    expect(serviceMock.listPromotorRequests).toHaveBeenCalledWith(
      user.id,
      undefined,
    );
  });

  it('GET /promotors/requests przekazuje filtr statusu', async () => {
    serviceMock.listPromotorRequests.mockResolvedValue([]);

    await controller.listPromotorRequests(user, PromotorRequestStatus.PENDING);

    expect(serviceMock.listPromotorRequests).toHaveBeenCalledWith(
      user.id,
      PromotorRequestStatus.PENDING,
    );
  });

  it('GET /promotors/groups/:groupId/requests pobiera zgloszenia grupy', async () => {
    const result = [{ id: requestId }];
    serviceMock.listGroupRequests.mockResolvedValue(result);

    await expect(controller.listGroupRequests(groupId)).resolves.toEqual(
      result,
    );
    expect(serviceMock.listGroupRequests).toHaveBeenCalledWith(groupId);
  });

  it('POST /promotors/groups/:groupId/requests przekazuje ID promotora i lidera', async () => {
    const dto = { promotorId } as CreatePromotorRequestDto;
    const result = { id: requestId, status: PromotorRequestStatus.PENDING };
    serviceMock.createRequest.mockResolvedValue(result);

    await expect(controller.createRequest(user, groupId, dto)).resolves.toEqual(
      result,
    );
    expect(serviceMock.createRequest).toHaveBeenCalledWith(
      groupId,
      promotorId,
      user.id,
    );
  });

  it('POST /promotors/requests/:requestId/accept przekazuje aktualnego uzytkownika', async () => {
    const result = { id: requestId, status: PromotorRequestStatus.ACCEPTED };
    serviceMock.acceptRequest.mockResolvedValue(result);

    await expect(controller.acceptRequest(user, requestId)).resolves.toEqual(
      result,
    );
    expect(serviceMock.acceptRequest).toHaveBeenCalledWith(
      requestId,
      user.id,
      undefined,
    );
  });

  it('POST /promotors/requests/:requestId/reject przekazuje powod odrzucenia', async () => {
    const dto = {
      message: 'Projekt poza zakresem',
    } as RejectPromotorRequestDto;
    const result = { id: requestId, status: PromotorRequestStatus.REJECTED };
    serviceMock.rejectRequest.mockResolvedValue(result);

    await expect(
      controller.rejectRequest(user, requestId, dto),
    ).resolves.toEqual(result);
    expect(serviceMock.rejectRequest).toHaveBeenCalledWith(
      requestId,
      user.id,
      dto.message,
    );
  });

  it('POST /promotors/requests/:requestId/cancel przekazuje ID uzytkownika', async () => {
    const result = { cancelled: true, id: requestId };
    serviceMock.cancelRequest.mockResolvedValue(result);

    await expect(controller.cancelRequest(user, requestId)).resolves.toEqual(
      result,
    );
    expect(serviceMock.cancelRequest).toHaveBeenCalledWith(requestId, user.id);
  });

  it('przekazuje wyjatek z serwisu zamiast go ukrywac', async () => {
    const error = new Error('testowy blad API');
    serviceMock.acceptRequest.mockRejectedValue(error);

    await expect(controller.acceptRequest(user, requestId)).rejects.toBe(error);
  });
});
