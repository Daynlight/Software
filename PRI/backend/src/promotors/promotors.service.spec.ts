import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Group } from '../database/groups/groups.entity';
import {
  JoinRequest,
  JoinRequestStatus,
} from '../database/join_requests/join-requests.entity';
import {
  PromotorRequest,
  PromotorRequestStatus,
} from '../database/promotor-request/promotor-request.entity';
import { User, UserRole } from '../database/users/users.entity';
import { UsersService } from '../database/users/users.service';
import { PromotorsService } from './promotors.service';

describe('PromotorsService', () => {
  const groupId = 'c6cf3932-c480-4cfd-b179-42f834732c27';
  const promotorId = 'd40a389c-6ba7-4a51-a9e1-9efb2e60d249';
  const leaderId = '891c522e-ad24-49ba-8030-bc9f768119f6';
  const outsiderId = '733815f3-38ea-4921-a144-19fb2c650392';
  const requestId = 'a645df0c-4180-42bf-97bd-42d919644bc2';
  const now = new Date('2026-12-01T10:00:00.000Z');

  const makeGroup = () => ({
    id: groupId,
    name: 'Zespol Alpha',
    leader: { id: leaderId },
    promotor_id: null as string | null,
  });

  const makePromotor = () => ({
    id: promotorId,
    usos_id: 12345,
    first_name: 'Anna',
    last_name: 'Nowak',
    email: 'anna@example.edu',
    role: UserRole.PROMOTOR,
    max_projects: 2,
  });

  const makeRequest = (overrides: Record<string, unknown> = {}) => ({
    id: requestId,
    group_id: groupId,
    promotor_id: promotorId,
    created_by_id: leaderId,
    status: PromotorRequestStatus.PENDING,
    message: null as string | null,
    group_responded_at: null as Date | null,
    promotor_responded_at: null as Date | null,
    created_at: now,
    group: makeGroup(),
    promotor: makePromotor(),
    ...overrides,
  });

  const usersMock = {
    findPromotors: jest.fn(),
    findById: jest.fn(),
    updateMaxProjects: jest.fn(),
  };

  const requestsRepoMock = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };

  const groupsRepoMock = {
    findOne: jest.fn(),
    count: jest.fn(),
  };

  // Uproszczone buildery TypeORM: nie polaczaja sie z prawdziwa baza.
  const lockedRequestBuilder = {
    setLock: jest.fn(),
    where: jest.fn(),
    getOne: jest.fn(),
  };

  const deleteBuilder = {
    delete: jest.fn(),
    from: jest.fn(),
    where: jest.fn(),
    andWhere: jest.fn(),
    execute: jest.fn(),
  };

  const requestRepositoryInTransaction = {
    createQueryBuilder: jest.fn(),
  };

  const managerMock = {
    getRepository: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const dataSourceMock = {
    transaction: jest.fn(),
  };

  let service: PromotorsService;

  beforeEach(() => {
    jest.resetAllMocks();

    usersMock.findPromotors.mockResolvedValue([makePromotor()]);
    usersMock.findById.mockResolvedValue(makePromotor());
    usersMock.updateMaxProjects.mockImplementation(
      async (_id: string, maxProjects: number) => ({
        ...makePromotor(),
        max_projects: maxProjects,
      }),
    );

    groupsRepoMock.findOne.mockResolvedValue(makeGroup());
    groupsRepoMock.count.mockResolvedValue(0);
    requestsRepoMock.find.mockResolvedValue([]);
    requestsRepoMock.findOne.mockResolvedValue(null);
    requestsRepoMock.create.mockImplementation((payload: object) => ({
      ...payload,
      id: requestId,
      created_at: now,
    }));
    requestsRepoMock.save.mockImplementation(async (record: unknown) => record);
    requestsRepoMock.remove.mockResolvedValue(undefined);

    lockedRequestBuilder.setLock.mockReturnValue(lockedRequestBuilder);
    lockedRequestBuilder.where.mockReturnValue(lockedRequestBuilder);
    lockedRequestBuilder.getOne.mockResolvedValue(makeRequest());

    deleteBuilder.delete.mockReturnValue(deleteBuilder);
    deleteBuilder.from.mockReturnValue(deleteBuilder);
    deleteBuilder.where.mockReturnValue(deleteBuilder);
    deleteBuilder.andWhere.mockReturnValue(deleteBuilder);
    deleteBuilder.execute.mockResolvedValue({ affected: 1 });

    requestRepositoryInTransaction.createQueryBuilder.mockReturnValue(
      lockedRequestBuilder,
    );
    managerMock.getRepository.mockReturnValue(requestRepositoryInTransaction);
    managerMock.findOne.mockImplementation(
      (entity: unknown, options?: { where?: { id?: string } }) => {
        if (entity === PromotorRequest && options?.where?.id === requestId) {
          return makeRequest();
        }
        if (entity === PromotorRequest) return null;
        if (entity === User) return makePromotor();
        return makeGroup();
      },
    );
    managerMock.count.mockResolvedValue(0);
    managerMock.create.mockImplementation((_entity: unknown, data: object) => ({
      ...data,
      id: requestId,
      created_at: now,
    }));
    managerMock.save.mockImplementation(
      async (_entity: unknown, record: unknown) => record,
    );
    managerMock.createQueryBuilder.mockReturnValue(deleteBuilder);
    dataSourceMock.transaction.mockImplementation(
      async (callback: (manager: typeof managerMock) => Promise<unknown>) =>
        callback(managerMock),
    );

    service = new PromotorsService(
      usersMock as unknown as UsersService,
      requestsRepoMock as unknown as Repository<PromotorRequest>,
      groupsRepoMock as unknown as Repository<Group>,
      dataSourceMock as unknown as DataSource,
    );
  });

  describe('list', () => {
    it('zwraca dane promotorow w kontrakcie API i przekazuje search', async () => {
      await expect(service.list('Anna')).resolves.toEqual([
        {
          id: promotorId,
          usosId: 12345,
          firstName: 'Anna',
          lastName: 'Nowak',
          email: 'anna@example.edu',
        },
      ]);
      expect(usersMock.findPromotors).toHaveBeenCalledWith('Anna');
    });

    describe('capacity', () => {
      it('returns the configured limit and count of assigned groups', async () => {
        groupsRepoMock.count.mockResolvedValue(1);

        await expect(service.getCapacity(promotorId)).resolves.toEqual({
          maxProjects: 2,
          acceptedProjects: 1,
        });
        expect(groupsRepoMock.count).toHaveBeenCalledWith({
          where: { promotor_id: promotorId },
        });
      });

      it('allows the promotor to update the fixed limit', async () => {
        groupsRepoMock.count.mockResolvedValue(1);

        await expect(service.updateCapacity(promotorId, 2)).resolves.toEqual({
          maxProjects: 2,
          acceptedProjects: 1,
        });
        expect(usersMock.updateMaxProjects).toHaveBeenCalledWith(promotorId, 2);
      });

      it.each([-1, 1.5, 2147483648])(
        'rejects an invalid project limit: %s',
        async (maxProjects) => {
          await expect(
            service.updateCapacity(promotorId, maxProjects),
          ).rejects.toThrow(BadRequestException);
        },
      );

      it('only allows promotors to view their capacity', async () => {
        usersMock.findById.mockResolvedValue({
          ...makePromotor(),
          role: UserRole.STUDENT,
        });

        await expect(service.getCapacity(promotorId)).rejects.toThrow(
          ForbiddenException,
        );
      });
    });

    it('zwraca pusta liste, gdy nie ma wynikow', async () => {
      usersMock.findPromotors.mockResolvedValue([]);
      await expect(service.list()).resolves.toEqual([]);
    });
  });

  describe('listGroupRequests', () => {
    it('zwraca 404, gdy grupa nie istnieje', async () => {
      groupsRepoMock.findOne.mockResolvedValue(null);
      await expect(service.listGroupRequests(groupId)).rejects.toThrow(
        NotFoundException,
      );
      expect(requestsRepoMock.find).not.toHaveBeenCalled();
    });

    it('pobiera i mapuje zgloszenia danej grupy', async () => {
      requestsRepoMock.find.mockResolvedValue([makeRequest()]);

      const result = await service.listGroupRequests(groupId);

      expect(requestsRepoMock.find).toHaveBeenCalledWith({
        where: { group_id: groupId },
        relations: ['promotor', 'group'],
        order: { created_at: 'DESC' },
      });
      expect(result).toEqual([
        expect.objectContaining({
          id: requestId,
          groupName: 'Zespol Alpha',
          promotorName: 'Anna Nowak',
          promotorEmail: 'anna@example.edu',
          status: PromotorRequestStatus.PENDING,
        }),
      ]);
    });
  });

  describe('listPromotorRequests', () => {
    it('filtruje zgłoszenia po zalogowanym promotorze', async () => {
      requestsRepoMock.find.mockResolvedValue([makeRequest()]);
      const result = await service.listPromotorRequests(promotorId);

      expect(requestsRepoMock.find).toHaveBeenCalledWith({
        where: { promotor_id: promotorId },
        relations: ['promotor', 'group'],
        order: { created_at: 'DESC' },
      });
      expect(result[0].groupId).toBe(groupId);
    });

    it('uwzglednia opcjonalny status', async () => {
      await service.listPromotorRequests(
        promotorId,
        PromotorRequestStatus.REJECTED,
      );

      expect(requestsRepoMock.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            promotor_id: promotorId,
            status: PromotorRequestStatus.REJECTED,
          },
        }),
      );
    });
  });

  describe('createRequest', () => {
    it('tworzy zgloszenie ze statusem PENDING jako lider grupy', async () => {
      const result = await service.createRequest(groupId, promotorId, leaderId);

      expect(managerMock.findOne).toHaveBeenCalledWith(Group, {
        where: { id: groupId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(managerMock.findOne).toHaveBeenCalledWith(User, {
        where: { id: promotorId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(managerMock.create).toHaveBeenCalledWith(PromotorRequest, {
        group_id: groupId,
        promotor_id: promotorId,
        created_by_id: leaderId,
        status: PromotorRequestStatus.PENDING,
        message: null,
      });
<<<<<<< HEAD
      expect(managerMock.save).toHaveBeenCalledWith(
        PromotorRequest,
        expect.objectContaining({ status: PromotorRequestStatus.PENDING }),
      );
=======
      expect(requestsRepoMock.save).toHaveBeenCalledTimes(1);
>>>>>>> dev
      expect(result).toEqual(
        expect.objectContaining({
          id: requestId,
          groupId,
          groupName: 'Zespol Alpha',
          promotorId,
          promotorName: 'Anna Nowak',
          promotorEmail: 'anna@example.edu',
          status: PromotorRequestStatus.PENDING,
          message: null,
          createdAt: now,
        }),
      );
    });

    it('zwraca 404, gdy grupa nie istnieje', async () => {
<<<<<<< HEAD
      managerMock.findOne.mockResolvedValueOnce(null);
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(NotFoundException);
      expect(managerMock.save).not.toHaveBeenCalled();
=======
      groupsRepoMock.findOne.mockResolvedValue(null);
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(NotFoundException);
      expect(requestsRepoMock.save).not.toHaveBeenCalled();
>>>>>>> dev
    });

    it('zwraca 409, gdy grupa ma juz przypisanego promotora', async () => {
      managerMock.findOne.mockResolvedValueOnce({
        ...makeGroup(),
        promotor_id: promotorId,
      });
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(ConflictException);
<<<<<<< HEAD
      expect(managerMock.save).not.toHaveBeenCalled();
    });

    it('zwraca 409, gdy promotor osiągnął limit projektów', async () => {
      managerMock.count.mockResolvedValue(2);

      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(ConflictException);
      expect(managerMock.save).not.toHaveBeenCalled();
=======
      expect(requestsRepoMock.save).not.toHaveBeenCalled();
>>>>>>> dev
    });

    it('zwraca 403, gdy zglaszajacy nie jest liderem grupy', async () => {
      await expect(
        service.createRequest(groupId, promotorId, outsiderId),
      ).rejects.toThrow(ForbiddenException);
<<<<<<< HEAD
      expect(managerMock.findOne).not.toHaveBeenCalledWith(
        User,
        expect.anything(),
      );
    });

    it('zwraca 404 dla nieistniejacego promotora', async () => {
      managerMock.findOne.mockImplementation((entity: unknown) =>
        entity === Group ? makeGroup() : null,
      );
=======
      expect(usersMock.findById).not.toHaveBeenCalled();
    });

    it('zwraca 404 dla nieistniejacego promotora', async () => {
      usersMock.findById.mockResolvedValue(null);
>>>>>>> dev
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(NotFoundException);
    });

    it('zwraca 400, gdy wskazany uzytkownik nie ma roli PROMOTOR', async () => {
<<<<<<< HEAD
      managerMock.findOne.mockImplementation((entity: unknown) =>
        entity === Group
          ? makeGroup()
          : { ...makePromotor(), role: 'not-promotor' as UserRole },
      );
=======
      usersMock.findById.mockResolvedValue({
        ...makePromotor(),
        role: 'not-promotor' as UserRole,
      });
>>>>>>> dev
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(BadRequestException);
    });

    it('zwraca 409 dla duplikatu oczekujacego zgloszenia do tego samego promotora', async () => {
<<<<<<< HEAD
      managerMock.findOne.mockImplementation((entity: unknown) =>
        entity === PromotorRequest
          ? makeRequest()
          : entity === User
            ? makePromotor()
            : makeGroup(),
      );
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(ConflictException);
      expect(managerMock.findOne).toHaveBeenCalledWith(PromotorRequest, {
=======
      requestsRepoMock.findOne.mockResolvedValue(makeRequest());
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).rejects.toThrow(ConflictException);
      expect(requestsRepoMock.findOne).toHaveBeenCalledWith({
>>>>>>> dev
        where: {
          group_id: groupId,
          promotor_id: promotorId,
          status: PromotorRequestStatus.PENDING,
        },
      });
      expect(managerMock.save).not.toHaveBeenCalled();
    });
  });

  describe('acceptRequest', () => {
<<<<<<< HEAD
    it('promotor acceptance locks the group and cancels pending join requests', async () => {
=======
    it('akceptacja promotora od razu przypisuje go do grupy', async () => {
      const group = makeGroup();
      managerMock.findOne.mockResolvedValue(group);
>>>>>>> dev
      const result = await service.acceptRequest(requestId, promotorId);

      expect(dataSourceMock.transaction).toHaveBeenCalledTimes(1);
      expect(lockedRequestBuilder.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
<<<<<<< HEAD
      expect(managerMock.findOne).toHaveBeenCalledWith(PromotorRequest, {
        where: { id: requestId },
      });
      expect(managerMock.findOne).toHaveBeenCalledWith(Group, {
        where: { id: groupId },
        lock: { mode: 'pessimistic_write' },
      });
      expect(managerMock.count).toHaveBeenCalledWith(Group, {
        where: { promotor_id: promotorId },
      });
=======
>>>>>>> dev
      expect(lockedRequestBuilder.where).toHaveBeenCalledWith(
        'req.id = :requestId',
        { requestId },
      );
      expect(managerMock.save).toHaveBeenCalledWith(
<<<<<<< HEAD
        Group,
        expect.objectContaining({ promotor_id: promotorId }),
      );
      expect(managerMock.save).toHaveBeenCalledWith(
        PromotorRequest,
        expect.objectContaining({ status: PromotorRequestStatus.ACCEPTED }),
      );
      expect(managerMock.update).toHaveBeenCalledWith(
        JoinRequest,
        {
          group_id: groupId,
          status: JoinRequestStatus.PENDING,
        },
        expect.objectContaining({
          status: JoinRequestStatus.CANCELLED,
          decided_by: promotorId,
        }),
      );
      expect(managerMock.update).not.toHaveBeenCalledWith(
        PromotorRequest,
        expect.anything(),
        expect.anything(),
=======
        PromotorRequest,
        expect.objectContaining({ status: PromotorRequestStatus.ACCEPTED }),
      );
      expect(managerMock.save).toHaveBeenCalledWith(
        Group,
        expect.objectContaining({ promotor_id: promotorId }),
>>>>>>> dev
      );
      expect(deleteBuilder.execute).toHaveBeenCalled();
      expect(result).toEqual(
        expect.objectContaining({
          id: requestId,
          groupName: 'Zespol Alpha',
          status: PromotorRequestStatus.ACCEPTED,
        }),
      );
    });

    it('automatically rejects other applications when acceptance fills the limit', async () => {
      managerMock.count.mockResolvedValue(1);

      await service.acceptRequest(requestId, promotorId);

      expect(managerMock.update).toHaveBeenCalledWith(
        PromotorRequest,
        {
          promotor_id: promotorId,
          status: PromotorRequestStatus.PENDING,
        },
        expect.objectContaining({
          status: PromotorRequestStatus.REJECTED,
          message: 'Promotor nie przyjmuje więcej projektów',
          promotor_responded_at: expect.any(Date),
        }),
      );
    });

    it('rejects acceptance when the promotor has reached their capacity', async () => {
      managerMock.count.mockResolvedValue(2);

      await expect(
        service.acceptRequest(requestId, promotorId),
      ).rejects.toThrow(ConflictException);
      expect(managerMock.save).not.toHaveBeenCalledWith(
        Group,
        expect.anything(),
      );
    });

    it('zwraca 404, jesli zgloszenie nie istnieje', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(null);
      await expect(
        service.acceptRequest(requestId, promotorId),
      ).rejects.toThrow(NotFoundException);
      expect(managerMock.save).not.toHaveBeenCalled();
    });

    it('zwraca 403, gdy inny uzytkownik probuje zaakceptowac', async () => {
      await expect(
        service.acceptRequest(requestId, outsiderId),
      ).rejects.toThrow(ForbiddenException);
<<<<<<< HEAD
      expect(managerMock.save).not.toHaveBeenCalled();
    });

    it('zwraca 409, gdy grupa ma juz przypisanego promotora', async () => {
      managerMock.findOne.mockImplementation((entity: unknown) =>
        entity === PromotorRequest
          ? makeRequest()
          : { ...makeGroup(), promotor_id: outsiderId },
      );

      await expect(
        service.acceptRequest(requestId, promotorId),
      ).rejects.toThrow(ConflictException);
      expect(lockedRequestBuilder.getOne).not.toHaveBeenCalled();
=======
>>>>>>> dev
      expect(managerMock.save).not.toHaveBeenCalled();
    });

    it('zwraca 409, gdy zgloszenie nie jest PENDING', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(
        makeRequest({ status: PromotorRequestStatus.REJECTED }),
      );
      await expect(
        service.acceptRequest(requestId, promotorId),
      ).rejects.toThrow(ConflictException);
      expect(deleteBuilder.execute).not.toHaveBeenCalled();
<<<<<<< HEAD
    });
  });

  describe('confirmRequest', () => {
    it('assigns the promotor and cancels pending group join requests', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(
        makeRequest({ status: PromotorRequestStatus.ACCEPTED_BY_PROMOTOR }),
      );

      const result = await service.confirmRequest(requestId, leaderId);

      expect(managerMock.findOne).toHaveBeenCalledWith(Group, {
        where: { id: groupId },
        relations: ['leader'],
        lock: { mode: 'pessimistic_write' },
      });
      expect(managerMock.save).toHaveBeenCalledWith(
        Group,
        expect.objectContaining({ promotor_id: promotorId }),
      );
      expect(managerMock.update).toHaveBeenCalledWith(
        JoinRequest,
        {
          group_id: groupId,
          status: JoinRequestStatus.PENDING,
        },
        expect.objectContaining({
          status: JoinRequestStatus.CANCELLED,
          decided_by: leaderId,
        }),
      );
      expect(result.status).toBe(PromotorRequestStatus.ACCEPTED);
    });

    it('does not assign a second promotor to an already locked group', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(
        makeRequest({ status: PromotorRequestStatus.ACCEPTED_BY_PROMOTOR }),
      );
      managerMock.findOne.mockResolvedValue({
        ...makeGroup(),
        promotor_id: 'another-promotor',
      });

      await expect(service.confirmRequest(requestId, leaderId)).rejects.toThrow(
        ConflictException,
      );
      expect(managerMock.update).not.toHaveBeenCalled();
=======
>>>>>>> dev
    });
  });

  describe('rejectRequest', () => {
    it.each([undefined, null, '', '   '])(
      'zwraca 400 dla pustego uzasadnienia: %s',
      async (message) => {
        await expect(
          service.rejectRequest(requestId, promotorId, message),
        ).rejects.toThrow(BadRequestException);
        expect(dataSourceMock.transaction).not.toHaveBeenCalled();
      },
    );

    it('odrzuca oczekujace zgloszenie i przycina biale znaki uzasadnienia', async () => {
      const result = await service.rejectRequest(
        requestId,
        promotorId,
        '  Brak dostepnych terminow  ',
      );

      expect(lockedRequestBuilder.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
      expect(managerMock.save).toHaveBeenCalledWith(
        PromotorRequest,
        expect.objectContaining({
          status: PromotorRequestStatus.REJECTED,
          message: 'Brak dostepnych terminow',
        }),
      );
      expect(result.status).toBe(PromotorRequestStatus.REJECTED);
      expect(result.message).toBe('Brak dostepnych terminow');
      expect(deleteBuilder.execute).not.toHaveBeenCalled();
    });

    it('zwraca 404, gdy zgloszenie nie istnieje', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(null);
      await expect(
        service.rejectRequest(requestId, promotorId, 'Powod'),
      ).rejects.toThrow(NotFoundException);
    });

    it('zwraca 403, gdy zgłoszenie odrzuca inny uzytkownik', async () => {
      await expect(
        service.rejectRequest(requestId, outsiderId, 'Powod'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('zwraca 409, gdy zgloszenie nie jest PENDING', async () => {
      lockedRequestBuilder.getOne.mockResolvedValue(
        makeRequest({ status: PromotorRequestStatus.ACCEPTED }),
      );
      await expect(
        service.rejectRequest(requestId, promotorId, 'Powod'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('cancelRequest', () => {
    it('usuwa oczekujace zgloszenie, jesli dziala lider grupy', async () => {
      requestsRepoMock.findOne.mockResolvedValue(makeRequest());

      await expect(service.cancelRequest(requestId, leaderId)).resolves.toEqual(
        {
          cancelled: true,
          id: requestId,
        },
      );
      expect(requestsRepoMock.remove).toHaveBeenCalledTimes(1);
      expect(requestsRepoMock.findOne).toHaveBeenCalledWith({
        where: { id: requestId },
        relations: ['group', 'group.leader'],
      });
    });

    it('zwraca 404, gdy zgloszenie nie istnieje', async () => {
      await expect(service.cancelRequest(requestId, leaderId)).rejects.toThrow(
        NotFoundException,
      );
      expect(requestsRepoMock.remove).not.toHaveBeenCalled();
    });

    it('zwraca 403, jesli zglaszajacy nie jest liderem grupy', async () => {
      requestsRepoMock.findOne.mockResolvedValue(makeRequest());
      await expect(
        service.cancelRequest(requestId, outsiderId),
      ).rejects.toThrow(ForbiddenException);
      expect(requestsRepoMock.remove).not.toHaveBeenCalled();
    });

    it('zwraca 409, gdy zgloszenie jest juz zaakceptowane', async () => {
      requestsRepoMock.findOne.mockResolvedValue(
        makeRequest({ status: PromotorRequestStatus.ACCEPTED }),
      );
      await expect(service.cancelRequest(requestId, leaderId)).rejects.toThrow(
        ConflictException,
      );
      expect(requestsRepoMock.remove).not.toHaveBeenCalled();
    });
  });
  describe('optional relation fallbacks', () => {
    it('maps requests without a group or promotor', async () => {
      requestsRepoMock.find.mockResolvedValue([
        makeRequest({ group: null, promotor: null, message: null }),
      ]);

      const [view] = await service.listGroupRequests(groupId);

      expect(view.groupName).toBe('');
      expect(view.promotorName).toBe('');
      expect(view.promotorEmail).toBeNull();
      expect(view.message).toBeNull();
    });

    it('supports leader_id and leaderId fallbacks when creating a request', async () => {
      groupsRepoMock.findOne.mockResolvedValueOnce({
        ...makeGroup(),
        name: undefined,
        leader: undefined,
        leader_id: leaderId,
      });
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).resolves.toMatchObject({ groupName: '' });

      groupsRepoMock.findOne.mockResolvedValueOnce({
        ...makeGroup(),
        leader: undefined,
        leader_id: undefined,
        leaderId,
      });
      await expect(
        service.createRequest(groupId, promotorId, leaderId),
      ).resolves.toMatchObject({ groupName: 'Zespol Alpha' });
    });

    it('handles missing groups and promotors when accepting', async () => {
      managerMock.findOne.mockResolvedValue(null);
      usersMock.findById.mockResolvedValue(null);

      const result = await service.acceptRequest(requestId, promotorId);

      expect(result.groupName).toBe('');
      expect(result.promotorName).toBe('');
      expect(result.promotorEmail).toBeNull();
    });

    it('handles missing groups and promotors when rejecting', async () => {
      managerMock.findOne.mockResolvedValue(null);
      usersMock.findById.mockResolvedValue(null);

      const result = await service.rejectRequest(
        requestId,
        promotorId,
        'Powód',
      );

      expect(result.groupName).toBe('');
      expect(result.promotorName).toBe('');
    });

    it('supports group leader fallbacks while cancelling', async () => {
      requestsRepoMock.findOne.mockResolvedValueOnce(
        makeRequest({ group: { leader: undefined, leader_id: leaderId } }),
      );
      await expect(service.cancelRequest(requestId, leaderId)).resolves.toEqual(
        {
          cancelled: true,
          id: requestId,
        },
      );

      requestsRepoMock.findOne.mockResolvedValueOnce(
        makeRequest({ group: { leader: undefined, leaderId } }),
      );
      await expect(service.cancelRequest(requestId, leaderId)).resolves.toEqual(
        {
          cancelled: true,
          id: requestId,
        },
      );

      requestsRepoMock.findOne.mockResolvedValueOnce(
        makeRequest({ group: null }),
      );
      await expect(service.cancelRequest(requestId, leaderId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});
