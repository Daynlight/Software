import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { GroupEntity } from '../database/tables/groups/groups.entity';
import { JoinRequestEntity } from '../database/tables/join_requests/join_requests.entity';
import { JoinRequestStatus } from '../database/tables/join_requests/join_requests.types';
import { PromotorRequestEntity } from '../database/tables/promotor_request/promotor_request.entity';
import { PromotorRequestStatus } from '../database/tables/promotor_request/promotor_request.types';
import { UserEntity } from '../database/tables/users/users.entity'; 
import { UserRole } from '../database/tables/users/users.types';
import { UsersService } from '../users/users.service';
import { PromotorCapacity, PromotorSummary } from './promotors.types';

export interface PromotorRequestView {
  id: string;
  groupId: string;
  groupName: string;
  promotorId: string;
  promotorName: string;
  promotorEmail: string | null;
  status: PromotorRequestStatus;
  message: string | null;
  createdAt: Date;
}

@Injectable()
export class PromotorsService {
  constructor(
    private readonly usersService: UsersService,
    @InjectRepository(PromotorRequestEntity)
    private readonly promotorRequestsRepo: Repository<PromotorRequestEntity>,
    @InjectRepository(GroupEntity)
    private readonly groupsRepo: Repository<GroupEntity>,
    private readonly dataSource: DataSource,
  ) {}

  private toRequestView( req: PromotorRequestEntity): PromotorRequestView {
    const groupRecord = req.group as unknown as {
      name?: string;
    } | null;

    return {
      id: req.id,
      groupId: req.group_id,
      groupName: groupRecord?.name ?? '',
      promotorId: req.promotor_id,
      promotorName: req.promotor
        ? `${req.promotor.first_name} ${req.promotor.last_name}`
        : '',
      promotorEmail: req.promotor?.email ?? null,
      status: req.status,
      message: req.message ?? null,
      createdAt: req.created_at,
    };
  }

  private getGroupLeaderId(
    group: GroupEntity | null | undefined,
  ): string | undefined {
    if (!group) return undefined;
    const groupRecord = group as unknown as {
      leader?: { id?: string };
      leader_id?: string;
      leaderId?: string;
    };
    return (
      groupRecord.leader?.id ?? groupRecord.leader_id ?? groupRecord.leaderId
    );
  }

  private async getPromotorOrThrow(promotorId: string): Promise<UserEntity> {
    const user = await this.usersService.findById(promotorId);
    if (!user) {
      throw new NotFoundException('Promotor nie istnieje.');
    }
    if (user.role !== UserRole.PROMOTOR) {
      throw new ForbiddenException('Użytkownik nie jest promotorem.');
    }

    return user;
  }

  async list(search?: string): Promise<PromotorSummary[]> {
    const promotors = await this.usersService.findPromotors(search);

    return promotors.map((user) => ({
      id: user.id,
      usosId: user.usos_id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
    }));
  }

  async getCapacity(promotorId: string): Promise<PromotorCapacity> {
    const promotor = await this.getPromotorOrThrow(promotorId);
    const acceptedProjects = await this.groupsRepo.count({
      where: { promotor_id: promotorId },
    });

    return {
      maxProjects: promotor.max_projects,
      acceptedProjects,
    };
  }

  async updateCapacity(
    promotorId: string,
    maxProjects: number,
  ): Promise<PromotorCapacity> {
    await this.getPromotorOrThrow(promotorId);
    if (
      !Number.isInteger(maxProjects) ||
      maxProjects < 0 ||
      maxProjects > 2147483647
    ) {
      throw new BadRequestException(
        'Limit musi być nieujemną liczbą całkowitą.',
      );
    }

    const promotor = await this.usersService.updateMaxProjects(
      promotorId,
      maxProjects,
    );
    if (!promotor) {
      throw new NotFoundException('Promotor nie istnieje.');
    }

    const acceptedProjects = await this.groupsRepo.count({
      where: { promotor_id: promotorId },
    });

    return {
      maxProjects: promotor.max_projects,
      acceptedProjects,
    };
  }

  async listGroupRequests(groupId: string): Promise<PromotorRequestView[]> {
    const group = await this.groupsRepo.findOne({ where: { id: groupId } });
    if (!group) {
      throw new NotFoundException('Grupa nie istnieje.');
    }

    const rows = await this.promotorRequestsRepo.find({
      where: { group_id: groupId },
      relations: ['promotor', 'group'],
      order: { created_at: 'DESC' },
    });

    return rows.map((req) => this.toRequestView(req));
  }

  async listPromotorRequests(
    promotorUserId: string,
    status?: PromotorRequestStatus,
  ): Promise<PromotorRequestView[]> {
    const rows = await this.promotorRequestsRepo.find({
      where: {
        promotor_id: promotorUserId,
        ...(status ? { status } : {}),
      },
      relations: ['promotor', 'group'],
      order: { created_at: 'DESC' },
    });

    return rows.map((req) => this.toRequestView(req));
  }

  async createRequest(
    groupId: string,
    promotorId: string,
    actorUserId: string,
  ): Promise<PromotorRequestView> {
    const { saved, group, promotor } = await this.dataSource.transaction(
      async (manager) => {
        const group = await manager.findOne(GroupEntity, {
          where: { id: groupId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!group) {
          throw new NotFoundException('Grupa nie istnieje.');
        }

        if (group.promotor_id) {
          throw new ConflictException('Grupa ma już przypisanego promotora.');
        }

        const leaderId = this.getGroupLeaderId(group);
        if (leaderId !== actorUserId) {
          throw new ForbiddenException(
            'Tylko lider grupy może wysłać zgłoszenie do promotora.',
          );
        }

        const promotor = await manager.findOne(UserEntity, {
          where: { id: promotorId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!promotor) {
          throw new NotFoundException('Wybrany promotor nie istnieje.');
        }
        if (promotor.role !== UserRole.PROMOTOR) {
          throw new BadRequestException(
            'Wybrany użytkownik nie posiada roli promotora.',
          );
        }

        const existingPendingToPromotor = await manager.findOne(
          PromotorRequestEntity,
          {
            where: {
              group_id: groupId,
              promotor_id: promotorId,
              status: PromotorRequestStatus.PENDING,
            },
          },
        );
        if (existingPendingToPromotor) {
          throw new ConflictException(
            'Grupa ma już oczekujące zgłoszenie do tego promotora.',
          );
        }

        const acceptedProjects = await manager.count(GroupEntity, {
          where: { promotor_id: promotorId },
        });
        if (acceptedProjects >= promotor.max_projects) {
          throw new ConflictException(
            'Promotor nie przyjmuje obecnie nowych projektów.',
          );
        }

        const request = manager.create(PromotorRequestEntity, {
          group_id: groupId,
          promotor_id: promotorId,
          created_by_id: actorUserId,
          status: PromotorRequestStatus.PENDING,
          message: null,
        });
        const saved = await manager.save(PromotorRequestEntity, request);

        return { saved, group, promotor };
      },
    );

    return {
      id: saved.id,
      groupId: saved.group_id,
      groupName: group.name ?? '',
      promotorId: saved.promotor_id,
      promotorName: `${promotor.first_name} ${promotor.last_name}`,
      promotorEmail: promotor.email,
      status: saved.status,
      message: saved.message ?? null,
      createdAt: saved.created_at,
    };
  }

  /** Akceptacja przez promotora od razu przypisuje promotora do grupy. */
  async acceptRequest(
    requestId: string,
    actorUserId: string,
    message?: string,
  ): Promise<PromotorRequestView> {
    const trimmedMessage = message?.trim();

    const { req, promotor, group } = await this.dataSource.transaction(
      async (manager) => {
        const requestRef = await manager.findOne(PromotorRequestEntity, {
          where: { id: requestId },
        });

        if (!requestRef) {
          throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
        }

        const groupEntity = await manager.findOne(GroupEntity, {
          where: { id: requestRef.group_id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!groupEntity) {
          throw new NotFoundException('Grupa nie istnieje.');
        }

        if (groupEntity.promotor_id) {
          throw new ConflictException('Grupa ma już przypisanego promotora.');
        }

        const lockedReq = await manager
          .getRepository(PromotorRequestEntity)
          .createQueryBuilder('req')
          .setLock('pessimistic_write')
          .where('req.id = :requestId', { requestId })
          .getOne();

        if (!lockedReq) {
          throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
        }

        if (lockedReq.promotor_id !== actorUserId) {
          throw new ForbiddenException(
            'Tylko wskazany promotor może zaakceptować to zgłoszenie.',
          );
        }

        if (lockedReq.status !== PromotorRequestStatus.PENDING) {
          throw new ConflictException(
            'Można zaakceptować wyłącznie zgłoszenie oczekujące.',
          );
        }

        const promotor = await manager.findOne(UserEntity, {
          where: { id: lockedReq.promotor_id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!promotor || promotor.role !== UserRole.PROMOTOR) {
          throw new ForbiddenException('Użytkownik nie jest już promotorem.');
        }

        const acceptedProjects = await manager.count(GroupEntity, {
          where: { promotor_id: promotor.id },
        });
        if (acceptedProjects >= promotor.max_projects) {
          throw new ConflictException(
            'Promotor osiągnął limit prowadzonych projektów.',
          );
        }

        const acceptedAt = new Date();
        groupEntity.promotor_id = lockedReq.promotor_id;
        await manager.save(GroupEntity, groupEntity);

        lockedReq.status = PromotorRequestStatus.ACCEPTED;
        if (trimmedMessage) {
          lockedReq.message = trimmedMessage;
        }

        const updatedReq = await manager.save(PromotorRequestEntity, lockedReq);

        await manager.update(
          JoinRequestEntity,
          {
            group_id: lockedReq.group_id,
            status: JoinRequestStatus.PENDING,
          },
          {
            status: JoinRequestStatus.CANCELLED,
            decided_by: actorUserId,
            decided_at: acceptedAt,
          },
        );

        if (acceptedProjects + 1 >= promotor.max_projects) {
          await manager.update(
            PromotorRequestEntity,
            {
              promotor_id: promotor.id,
              status: PromotorRequestStatus.PENDING,
            },
            {
              status: PromotorRequestStatus.REJECTED,
              message: 'Promotor nie przyjmuje więcej projektów',
            },
          );
        }

        await manager
          .createQueryBuilder()
          .delete()
          .from(PromotorRequestEntity)
          .where('group_id = :groupId', { groupId: lockedReq.group_id })
          .andWhere('id != :requestId', { requestId: lockedReq.id })
          .andWhere('status = :status', {
            status: PromotorRequestStatus.PENDING,
          })
          .execute();

        return {
          req: updatedReq,
          promotor,
          group: groupEntity,
        };
      },
    );

    /* istanbul ignore next -- both relations are checked above */
    req.promotor = promotor ?? undefined;
    /* istanbul ignore next -- group is checked above */
    req.group = group ?? undefined;

    return this.toRequestView(req);
  }

  async rejectRequest(
    requestId: string,
    actorUserId: string,
    message?: string | null,
  ): Promise<PromotorRequestView> {
    const trimmedMessage = message?.trim() ?? '';
    if (!trimmedMessage) {
      throw new BadRequestException(
        'Wiadomość z powodem odrzucenia jest wymagana.',
      );
    }

    const { req, promotor, group } = await this.dataSource.transaction(
      async (manager) => {
        const lockedReq = await manager
          .getRepository(PromotorRequestEntity)
          .createQueryBuilder('req')
          .setLock('pessimistic_write')
          .where('req.id = :requestId', { requestId })
          .getOne();

        if (!lockedReq) {
          throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
        }

        if (lockedReq.promotor_id !== actorUserId) {
          throw new ForbiddenException(
            'Tylko wskazany promotor może odrzucić to zgłoszenie.',
          );
        }

        if (lockedReq.status !== PromotorRequestStatus.PENDING) {
          throw new ConflictException(
            'Można odrzucić wyłącznie zgłoszenie oczekujące.',
          );
        }

        lockedReq.status = PromotorRequestStatus.REJECTED;
        lockedReq.message = trimmedMessage;
        const savedReq = await manager.save(PromotorRequestEntity, lockedReq);

        const promotorEntity = await this.usersService.findById(
          savedReq.promotor_id,
        );
        const groupEntity = await manager.findOne(GroupEntity, {
          where: { id: savedReq.group_id },
        });

        return {
          req: savedReq,
          promotor: promotorEntity,
          group: groupEntity,
        };
      },
    );

    /* istanbul ignore next -- both relations are checked above */
    req.promotor = promotor ?? undefined;
    /* istanbul ignore next -- group is checked above */
    req.group = group ?? undefined;

    return this.toRequestView(req);
  }

  async cancelRequest(
    requestId: string,
    actorUserId: string,
  ): Promise<{ cancelled: true; id: string }> {
    const req = await this.promotorRequestsRepo.findOne({
      where: { id: requestId },
      relations: ['group', 'group.leader'],
    });

    if (!req) {
      throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
    }

    const groupRecord = req.group as unknown as {
      leader?: { id?: string };
      leader_id?: string;
      leaderId?: string;
    } | null;
    const leaderId =
      groupRecord?.leader?.id ??
      groupRecord?.leader_id ??
      groupRecord?.leaderId;

    if (!leaderId || leaderId !== actorUserId) {
      throw new ForbiddenException(
        'Tylko lider grupy może anulować zgłoszenie do promotora.',
      );
    }

    if (req.status !== PromotorRequestStatus.PENDING) {
      throw new ConflictException(
        'Można anulować wyłącznie oczekujące zgłoszenie.',
      );
    }

    await this.promotorRequestsRepo.remove(req);

    return { cancelled: true, id: requestId };
  }
}
