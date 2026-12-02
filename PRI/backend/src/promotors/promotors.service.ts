import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Group } from '../database/groups/groups.entity';
import {
  PromotorRequest,
  PromotorRequestStatus,
} from '../database/promotor-request/promotor-request.entity';
import { UserRole } from '../database/users/users.entity';
import { UsersService } from '../database/users/users.service';
import { PromotorSummary } from './promotors.types';

export interface PromotorRequestView {
  id: string;
  groupId: string;
  groupName: string;
  promotorId: string;
  promotorName: string;
  promotorEmail: string | null;
  status: PromotorRequestStatus;
  message: string | null;
  promotorRespondedAt: Date | null;
  groupRespondedAt: Date | null;
  createdAt: Date;
}

@Injectable()
export class PromotorsService {
  constructor(
    private readonly usersService: UsersService,
    @InjectRepository(PromotorRequest)
    private readonly promotorRequestsRepo: Repository<PromotorRequest>,
    @InjectRepository(Group)
    private readonly groupsRepo: Repository<Group>,
    private readonly dataSource: DataSource,
  ) {}

  private toRequestView(req: PromotorRequest): PromotorRequestView {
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
      promotorRespondedAt: req.promotor_responded_at ?? null,
      groupRespondedAt: req.group_responded_at ?? null,
      createdAt: req.created_at,
    };
  }

  private getGroupLeaderId(group: Group | null | undefined): string | undefined {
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
    const group = await this.groupsRepo.findOne({
      where: { id: groupId },
      relations: ['leader'],
    });
    if (!group) {
      throw new NotFoundException('Grupa nie istnieje.');
    }

    const groupRecord = group as unknown as {
      name?: string;
      promotor_id?: string | null;
    };

    if (groupRecord.promotor_id) {
      throw new ConflictException('Grupa ma już przypisanego promotora.');
    }

    const leaderId = this.getGroupLeaderId(group);
    if (leaderId !== actorUserId) {
      throw new ForbiddenException(
        'Tylko lider grupy może wysłać zgłoszenie do promotora.',
      );
    }

    const promotor = await this.usersService.findById(promotorId);
    if (!promotor) {
      throw new NotFoundException('Wybrany promotor nie istnieje.');
    }
    if (promotor.role !== UserRole.PROMOTOR) {
      throw new BadRequestException(
        'Wybrany użytkownik nie posiada roli promotora.',
      );
    }

    const existingActiveToPromotor = await this.promotorRequestsRepo.findOne({
      where: {
        group_id: groupId,
        promotor_id: promotorId,
        status: In([
          PromotorRequestStatus.PENDING,
          PromotorRequestStatus.ACCEPTED_BY_PROMOTOR,
        ]),
      },
    });
    if (existingActiveToPromotor) {
      throw new ConflictException(
        'Grupa ma już aktywne zgłoszenie do tego promotora.',
      );
    }

    const entity = this.promotorRequestsRepo.create({
      group_id: groupId,
      promotor_id: promotorId,
      created_by_id: actorUserId,
      status: PromotorRequestStatus.PENDING,
      message: null,
      promotor_responded_at: null,
      group_responded_at: null,
    });

    const saved = await this.promotorRequestsRepo.save(entity);

    return {
      id: saved.id,
      groupId: saved.group_id,
      groupName: groupRecord.name ?? '',
      promotorId: saved.promotor_id,
      promotorName: `${promotor.first_name} ${promotor.last_name}`,
      promotorEmail: promotor.email,
      status: saved.status,
      message: saved.message ?? null,
      promotorRespondedAt: saved.promotor_responded_at ?? null,
      groupRespondedAt: saved.group_responded_at ?? null,
      createdAt: saved.created_at,
    };
  }

  /** Krok 2: akceptacja przez promotora (PENDING -> ACCEPTED_BY_PROMOTOR). */
  async acceptRequest(
    requestId: string,
    actorUserId: string,
    message?: string | null,
  ): Promise<PromotorRequestView> {
    const trimmedMessage = message?.trim() || null;

    const { req, promotor, group } = await this.dataSource.transaction(
      async (manager) => {
        const lockedReq = await manager
          .getRepository(PromotorRequest)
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

        lockedReq.status = PromotorRequestStatus.ACCEPTED_BY_PROMOTOR;
        lockedReq.promotor_responded_at = new Date();
        if (trimmedMessage) {
          lockedReq.message = trimmedMessage;
        }

        const updatedReq = await manager.save(PromotorRequest, lockedReq);

        const promotorEntity = await this.usersService.findById(
          lockedReq.promotor_id,
        );
        const groupEntity = await manager.findOne(Group, {
          where: { id: lockedReq.group_id },
        });

        return {
          req: updatedReq,
          promotor: promotorEntity,
          group: groupEntity,
        };
      },
    );

    req.promotor = promotor ?? undefined;
    req.group = group ?? undefined;

    return this.toRequestView(req);
  }

  /** Krok 3: finalne potwierdzenie przez lidera grupy (ACCEPTED_BY_PROMOTOR -> ACCEPTED). */
  async confirmRequest(
    requestId: string,
    actorUserId: string,
  ): Promise<PromotorRequestView> {
    const { req, promotor, group } = await this.dataSource.transaction(
      async (manager) => {
        const lockedReq = await manager
          .getRepository(PromotorRequest)
          .createQueryBuilder('req')
          .setLock('pessimistic_write')
          .where('req.id = :requestId', { requestId })
          .getOne();

        if (!lockedReq) {
          throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
        }

        const groupEntity = await manager.findOne(Group, {
          where: { id: lockedReq.group_id },
          relations: ['leader'],
        });

        const leaderId = this.getGroupLeaderId(groupEntity);
        if (!leaderId || leaderId !== actorUserId) {
          throw new ForbiddenException(
            'Tylko lider grupy może potwierdzić wybór promotora.',
          );
        }

        if (lockedReq.status !== PromotorRequestStatus.ACCEPTED_BY_PROMOTOR) {
          throw new ConflictException(
            'Można potwierdzić wyłącznie zgłoszenie zaakceptowane przez promotora.',
          );
        }

        if (groupEntity) {
          const groupRecord = groupEntity as unknown as {
            promotor_id?: string | null;
          };
          if ('promotor_id' in groupRecord) {
            groupRecord.promotor_id = lockedReq.promotor_id;
            await manager.save(Group, groupEntity);
          }
        }

        lockedReq.status = PromotorRequestStatus.ACCEPTED;
        lockedReq.group_responded_at = new Date();
        const updatedReq = await manager.save(PromotorRequest, lockedReq);

        await manager
          .createQueryBuilder()
          .delete()
          .from(PromotorRequest)
          .where('group_id = :groupId', { groupId: lockedReq.group_id })
          .andWhere('id != :requestId', { requestId: lockedReq.id })
          .andWhere('status IN (:...statuses)', {
            statuses: [
              PromotorRequestStatus.PENDING,
              PromotorRequestStatus.ACCEPTED_BY_PROMOTOR,
            ],
          })
          .execute();

        const promotorEntity = await this.usersService.findById(
          lockedReq.promotor_id,
        );

        return {
          req: updatedReq,
          promotor: promotorEntity,
          group: groupEntity,
        };
      },
    );

    req.promotor = promotor ?? undefined;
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
          .getRepository(PromotorRequest)
          .createQueryBuilder('req')
          .setLock('pessimistic_write')
          .where('req.id = :requestId', { requestId })
          .getOne();

        if (!lockedReq) {
          throw new NotFoundException('Zgłoszenie do promotora nie istnieje.');
        }

        const groupEntity = await manager.findOne(Group, {
          where: { id: lockedReq.group_id },
          relations: ['leader'],
        });
        const leaderId = this.getGroupLeaderId(groupEntity);

        const isPromotorRejectingPending =
          lockedReq.promotor_id === actorUserId &&
          lockedReq.status === PromotorRequestStatus.PENDING;

        const isLeaderDecliningAccepted =
          Boolean(leaderId) &&
          leaderId === actorUserId &&
          lockedReq.status === PromotorRequestStatus.ACCEPTED_BY_PROMOTOR;

        if (!isPromotorRejectingPending && !isLeaderDecliningAccepted) {
          if (
            lockedReq.status !== PromotorRequestStatus.PENDING &&
            lockedReq.status !== PromotorRequestStatus.ACCEPTED_BY_PROMOTOR
          ) {
            throw new ConflictException(
              'Zgłoszenie nie może zostać odrzucone w obecnym statusie.',
            );
          }
          throw new ForbiddenException(
            'Brak uprawnień do odrzucenia tego zgłoszenia.',
          );
        }

        const now = new Date();
        lockedReq.status = PromotorRequestStatus.REJECTED;
        lockedReq.message = trimmedMessage;
        if (isPromotorRejectingPending) {
          lockedReq.promotor_responded_at = now;
        } else {
          lockedReq.group_responded_at = now;
        }

        const savedReq = await manager.save(PromotorRequest, lockedReq);

        const promotorEntity = await this.usersService.findById(
          savedReq.promotor_id,
        );

        return {
          req: savedReq,
          promotor: promotorEntity,
          group: groupEntity,
        };
      },
    );

    req.promotor = promotor ?? undefined;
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

    const leaderId = this.getGroupLeaderId(req.group);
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
