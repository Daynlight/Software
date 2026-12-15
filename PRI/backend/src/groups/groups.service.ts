import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not, QueryFailedError, Repository } from 'typeorm';
import { AcademicYearEntity } from '../database/tables/academic_year/academic_year.entity';
import { JoinRequestEntity } from '../database/tables/join_requests/join_requests.entity';
import { JoinRequestStatus } from '../database/tables/join_requests/join_requests.types';
import { GroupMemberEntity } from '../database/tables/groups_members/groups_members.entity';
import { GroupMemberRole } from '../database/tables/groups_members/groups_members.types';
import { GroupEntity } from '../database/tables/groups/groups.entity';
import { UserEntity } from '../database/tables/users/users.entity';
import { UserRole } from '../database/tables/users/users.types';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { ListJoinRequestsQueryDto } from './dto/list-join-requests.dto';
import { SearchGroupsQueryDto } from './dto/search-groups.dto';
import { GroupWarning, GroupWarningCode, RECOMMENDED_MEMBERS, groupSizeWarnings } from './groups.constants';
import { GroupMemberView, GroupSummary, JoinRequestResult, JoinRequestView, Paginated } from './groups.types';
import { PromotorRequestEntity } from '../database/tables/promotor_request/promotor_request.entity';
import { PromotorRequestStatus } from '../database/tables/promotor_request/promotor_request.types';

interface AcceptSuccess {
  status: 'ok';
  request: JoinRequestEntity;
  target: UserEntity;
  memberCount: number;
}

interface AcceptConflict {
  status: 'conflict';
  reason: 'USER_IN_GROUP' | 'GROUP_FULL';
}

type AcceptOutcome = AcceptSuccess | AcceptConflict;

interface GroupLimits {
  minUsers: number;
  maxUsers: number;
  academicYear: AcademicYearEntity;
}

export interface UpdateGroupCapInput {
  maxMembers?: number | null;
}

@Injectable()
export class GroupsService {
  constructor(
    @InjectRepository(GroupEntity)
    private readonly groupsRepository: Repository<GroupEntity>,
    @InjectRepository(GroupMemberEntity)
    private readonly membersRepository: Repository<GroupMemberEntity>,
    @InjectRepository(JoinRequestEntity)
    private readonly requestsRepository: Repository<JoinRequestEntity>,
    @InjectRepository(AcademicYearEntity)
    private readonly academicYearsRepository: Repository<AcademicYearEntity>,
    private readonly dataSource: DataSource,
  ) {}

  private async getGroupLimits(): Promise<GroupLimits> {
    const activeYear = await this.academicYearsRepository.findOne({
      where: { is_active: true },
    });

    if (!activeYear) {
      throw new NotFoundException('Brak aktywnego roku akademickiego');
    }

    if (activeYear.max_users_in_group < activeYear.min_users_in_group) {
      throw new BadRequestException(
        `Nieprawidłowa konfiguracja roku akademickiego ${activeYear.year}: maksymalny limit (${activeYear.max_users_in_group}) jest mniejszy od minimalnego (${activeYear.min_users_in_group})`,
      );
    }

    return {
      minUsers: activeYear.min_users_in_group,
      maxUsers: activeYear.max_users_in_group,
      academicYear: activeYear,
    };
  }

  private getGroupCapValue(group: Pick<GroupEntity, 'max_members'>): number | null {
    return group.max_members ?? null;
  }

  /** Efektywny limit = własny limit grupy (jeśli jest) ograniczony przez rok akademicki. */
  private getEffectiveMaxMembers(
    group: Pick<GroupEntity, 'max_members'>,
    limits: GroupLimits,
  ): number {
    const rawCap = this.getGroupCapValue(group) ?? limits.maxUsers;
    return Math.min(rawCap, limits.maxUsers);
  }

  private assertGroupFormationOpen(
    limits: GroupLimits,
    now = new Date(),
  ): void {
    const { academicYear } = limits;

    if (now < academicYear.group_creation_starts_at) {
      throw new BadRequestException(
        'Tworzenie grup i wysyłanie próśb o dołączenie jeszcze się nie rozpoczęło',
      );
    }

    if (now >= academicYear.project_starts_at) {
      throw new BadRequestException(
        'Etap tworzenia grup i obsługi próśb o dołączenie zakończył się wraz ze startem projektu',
      );
    }

    if (academicYear.ends_at && now > academicYear.ends_at) {
      throw new BadRequestException('Aktywny rok akademicki już się zakończył');
    }
  }

  /**
   * Waliduje własny limit grupy względem roku akademickiego i składu grupy.
   * null = brak własnego limitu (obowiązuje maksimum roku akademickiego).
   */
  private assertValidGroupCap(
    nextMaxMembers: number | null,
    currentMemberCount: number,
    limits: GroupLimits,
  ): number | null {
    if (nextMaxMembers === null) {
      if (currentMemberCount > limits.maxUsers) {
        throw new BadRequestException(
          `Grupa ma obecnie ${currentMemberCount} członków, co przekracza maksymalny limit roku akademickiego (${limits.maxUsers})`,
        );
      }
      return null;
    }

    if (!Number.isInteger(nextMaxMembers)) {
      throw new BadRequestException(
        'Maksymalna liczba członków grupy musi być liczbą całkowitą',
      );
    }

    if (nextMaxMembers < 1) {
      throw new BadRequestException(
        'Maksymalna liczba członków grupy musi wynosić co najmniej 1',
      );
    }

    if (nextMaxMembers < limits.minUsers) {
      throw new BadRequestException(
        `Limit grupy (${nextMaxMembers}) nie może być mniejszy niż minimum roku akademickiego (${limits.minUsers})`,
      );
    }

    if (nextMaxMembers > limits.maxUsers) {
      throw new BadRequestException(
        `Limit grupy (${nextMaxMembers}) nie może przekraczać limitu roku akademickiego (${limits.maxUsers})`,
      );
    }

    if (nextMaxMembers < currentMemberCount) {
      throw new BadRequestException(
        `Limit grupy (${nextMaxMembers}) nie może być mniejszy niż aktualna liczba członków (${currentMemberCount})`,
      );
    }

    return nextMaxMembers;
  }

  private buildRequestWarnings(
    memberCountAfterChange: number,
    limits: GroupLimits,
    effectiveMaxMembers = limits.maxUsers,
  ): GroupWarning[] {
    const warnings: GroupWarning[] = [
      ...groupSizeWarnings(memberCountAfterChange),
    ];

    if (memberCountAfterChange < limits.minUsers) {
      warnings.push({
        code: GroupWarningCode.GROUP_IS_LARGE,
        message: `Grupa ma obecnie ${memberCountAfterChange} z wymaganych minimalnie ${limits.minUsers} członków w roku ${limits.academicYear.year}.`,
      });
    } else if (memberCountAfterChange >= effectiveMaxMembers) {
      warnings.push({
        code: GroupWarningCode.GROUP_IS_FULL,
        message: `Grupa osiągnęła limit ${effectiveMaxMembers} członków (limit roku akademickiego: ${limits.maxUsers}).`,
      });
    }

    return warnings;
  }

  async create(
    user: UsosSessionUser,
    dto: CreateGroupDto,
  ): Promise<GroupSummary> {
    this.assertStudent(user);
    const limits = await this.getGroupLimits();
    this.assertGroupFormationOpen(limits);

    if (limits.maxUsers < 1) {
      throw new BadRequestException(
        'Maksymalna liczba użytkowników w grupie musi wynosić co najmniej 1',
      );
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const existingMembership = await manager.findOne(GroupMemberEntity, {
          where: { user_id: user.id },
        });

        if (existingMembership) {
          throw new ConflictException('Użytkownik należy już do grupy');
        }

        const group = manager.create(GroupEntity, {
          name: dto.name,
          description: dto.description,
          is_listed: false,
          leader_id: user.id,
          member_count: 1,
          max_members: null,
        });
        await manager.save(group);

        await manager.save(
          manager.create(GroupMemberEntity, {
            group_id: group.id,
            user_id: user.id,
            role: GroupMemberRole.LEADER,
          }),
        );

        await manager.update(
          JoinRequestEntity,
          { user_id: user.id, status: JoinRequestStatus.PENDING },
          { status: JoinRequestStatus.CANCELLED },
        );

        return this.toSummary(
          group,
          {
            id: user.id,
            first_name: user.firstName,
            last_name: user.lastName,
          },
          true,
          JoinRequestStatus.ACCEPTED,
          limits,
        );
      });
    } catch (error) {
      this.rethrowUnique(error, 'Użytkownik należy już do grupy');
      this.rethrowCheckViolation(
        error,
        'Nieprawidłowa liczebność grupy względem ograniczeń roku akademickiego',
      );
      throw error;
    }
  }

  async update(
    user: UsosSessionUser,
    groupId: string,
    dto: UpdateGroupDto,
  ): Promise<GroupSummary> {
    await this.assertLeader(groupId, user.id);
    const limits = await this.getGroupLimits();

    if (
      dto.name === undefined &&
      dto.description === undefined &&
      dto.maxMembers === undefined
    ) {
      throw new BadRequestException(
        'Podaj nazwę, opis lub limit liczebności grupy',
      );
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const group = await this.lockGroup(manager, groupId);
        await this.assertLeaderMembership(manager, groupId, user.id);
        this.assertUnlocked(group);

        if (dto.name !== undefined) {
          group.name = dto.name.trim();
        }

        if (dto.description !== undefined) {
          group.description = dto.description.trim();
        }

        if (dto.maxMembers !== undefined) {
          // Walidacja po zablokowaniu wiersza, więc member_count jest aktualny.
          group.max_members = this.assertValidGroupCap(
            dto.maxMembers,
            group.member_count,
            limits,
          );
        }

        await manager.save(group);

        const leader = await manager.findOne(UserEntity, {
          where: { id: group.leader_id },
        });

        return this.toSummary(
          group,
          leader ?? {
            id: user.id,
            first_name: user.firstName,
            last_name: user.lastName,
          },
          true,
          JoinRequestStatus.ACCEPTED,
          limits,
        );
      });
    } catch (error) {
      this.rethrowCheckViolation(
        error,
        `Nieprawidłowy limit grupy względem składu grupy lub ograniczeń roku akademickiego (${limits.minUsers}–${limits.maxUsers})`,
      );
      throw error;
    }
  }

  async publishListing(
    user: UsosSessionUser,
    groupId: string,
  ): Promise<GroupSummary> {
    const limits = await this.getGroupLimits();

    return this.dataSource.transaction(async (manager) => {
      const group = await this.lockGroup(manager, groupId);
      await this.assertLeaderMembership(manager, groupId, user.id);
      this.assertUnlocked(group);

      group.is_listed = true;
      await manager.save(group);

      const updatedGroup = await manager.findOne(GroupEntity, {
        where: { id: groupId },
        relations: { leader: true },
      });

      if (!updatedGroup) {
        throw new NotFoundException('Grupa nie istnieje');
      }

      return this.toSummary(
        updatedGroup,
        updatedGroup.leader,
        true,
        JoinRequestStatus.ACCEPTED,
        limits,
      );
    });
  }

  async updateCap(
    user: UsosSessionUser,
    groupId: string,
    dto: UpdateGroupCapInput,
  ): Promise<GroupSummary> {
    if (dto.maxMembers === undefined) {
      throw new BadRequestException('Podaj nowy limit liczebności grupy');
    }

    return this.update(user, groupId, { maxMembers: dto.maxMembers });
  }

  async leave(user: UsosSessionUser, groupId: string): Promise<void> {
    const limits = await this.getGroupLimits();

    await this.dataSource.transaction(async (manager) => {
      const group = await this.lockGroup(manager, groupId);
      this.assertUnlocked(group);

      const membership = await manager.findOne(GroupMemberEntity, {
        where: { group_id: groupId, user_id: user.id },
      });

      if (!membership) {
        throw new ForbiddenException('Nie należysz do tej grupy');
      }

      if (group.member_count <= 1) {
        await manager.remove(group);
        return;
      }

      if (
        group.member_count >= limits.minUsers &&
        group.member_count - 1 < limits.minUsers
      ) {
        throw new BadRequestException(
          `Grupa musi liczyć co najmniej ${limits.minUsers} użytkowników`,
        );
      }

      if (membership.role === GroupMemberRole.LEADER) {
        const newLeader = await manager
          .getRepository(GroupMemberEntity)
          .createQueryBuilder('member')
          .where('member.group_id = :groupId', { groupId })
          .andWhere('member.user_id != :userId', { userId: user.id })
          .orderBy('RANDOM()')
          .limit(1)
          .getOne();

        if (!newLeader) {
          await manager.remove(group);
          return;
        }

        await manager.remove(membership);
        newLeader.role = GroupMemberRole.LEADER;
        await manager.save(newLeader);
        group.leader_id = newLeader.user_id;
      } else {
        await manager.remove(membership);
      }

      group.member_count -= 1;
      await manager.save(group);
    });
  }

  async members(
    user: UsosSessionUser,
    groupId: string,
  ): Promise<GroupMemberView[]> {
    const group = await this.getGroupOrThrow(groupId);
    const groupPromotorId = group.promotor_id ?? null;

    const actor = await this.membersRepository.findOne({
      where: { group_id: groupId, user_id: user.id },
    });

    const hasAcceptedPromotorRequestEntity =
      !actor && groupPromotorId !== user.id
        ? Boolean(
            await this.dataSource.manager.count(PromotorRequestEntity, {
              where: {
                group_id: groupId,
                promotor_id: user.id,
                status: PromotorRequestStatus.ACCEPTED,
              },
            }),
          )
        : false;

    const isAssignedPromotor =
      Boolean(groupPromotorId && groupPromotorId === user.id) ||
      hasAcceptedPromotorRequestEntity;

    if (!actor && !isAssignedPromotor) {
      throw new ForbiddenException('Tylko członkowie grupy widzą jej skład');
    }

    const rows = await this.membersRepository.find({
      where: { group_id: groupId },
      relations: { user: true },
      order: { role: 'ASC', joined_at: 'ASC' },
    });

    const memberViews: GroupMemberView[] = rows.map((row) => ({
      id: row.id,
      role: row.role,
      joinedAt: row.joined_at,
      user: {
        id: row.user.id,
        firstName: row.user.first_name,
        lastName: row.user.last_name,
        studentNumber: row.user.student_number,
        email: row.user.email,
      },
    }));

    let effectivePromotorId = groupPromotorId;
    if (!effectivePromotorId) {
      const acceptedReq = await this.dataSource.manager.findOne(
        PromotorRequestEntity,
        {
          where: {
            group_id: groupId,
            status: PromotorRequestStatus.ACCEPTED,
          },
          order: { created_at: 'DESC' },
        },
      );
      effectivePromotorId = acceptedReq?.promotor_id ?? null;
    }

    const alreadyListed = effectivePromotorId
      ? memberViews.some((item) => item.user.id === effectivePromotorId)
      : true;

    if (effectivePromotorId && !alreadyListed) {
      const promotorUserEntity = await this.dataSource.manager.findOne(UserEntity, {
        where: { id: effectivePromotorId },
      });

      if (promotorUserEntity) {
        const promotorRole =
          (GroupMemberRole as unknown as Record<string, GroupMemberView['role']>)
            .PROMOTOR ?? ('PROMOTOR' as GroupMemberView['role']);

        memberViews.push({
          id: `promotor-${promotorUserEntity.id}`,
          role: promotorRole,
          joinedAt: group.updated_at ?? group.created_at,
          user: {
            id: promotorUserEntity.id,
            firstName: promotorUserEntity.first_name,
            lastName: promotorUserEntity.last_name,
            studentNumber: promotorUserEntity.student_number,
            email: promotorUserEntity.email,
          },
        });
      }
    }

    return memberViews;
  }

  async search(
    user: UsosSessionUser,
    query: SearchGroupsQueryDto,
  ): Promise<Paginated<GroupSummary>> {
    const limits = await this.getGroupLimits();
    const builder = this.groupsRepository
      .createQueryBuilder('g')
      .innerJoinAndSelect('g.leader', 'leader');

    if (!query.mine) {
      builder.andWhere('g.is_listed = true');
    }

    if (query.search) {
      const search = this.likePattern(query.search);
      builder.andWhere(
        `(g.name ILIKE :search OR g.description ILIKE :search OR leader.first_name ILIKE :search OR leader.last_name ILIKE :search)`,
        { search },
      );
    }

    if (query.leader) {
      const leader = this.likePattern(query.leader);
      builder.andWhere(
        `(leader.first_name || ' ' || leader.last_name) ILIKE :leader`,
        { leader },
      );
    }

    if (query.mine) {
      builder.andWhere(
        `(EXISTS (SELECT 1 FROM group_members membership WHERE membership.group_id = g.id AND membership.user_id = :currentUserEntityId) OR g.promotor_id = :currentUserId)`,
        { currentUserEntityId: user.id },
      );
    }

    const effectiveCapSql = `LEAST(COALESCE(g.max_members, CAST(:academicMax AS int)), CAST(:academicMax AS int))`;

    if (query.hasFreeSlots !== undefined) {
      builder.andWhere(
        query.hasFreeSlots
          ? `g.member_count < ${effectiveCapSql}`
          : `g.member_count >= ${effectiveCapSql}`,
        { academicMax: limits.maxUsers },
      );
    }

    if (query.minFreeSlots !== undefined) {
      builder.andWhere(`${effectiveCapSql} - g.member_count >= :minFreeSlots`, {
        academicMax: limits.maxUsers,
        minFreeSlots: query.minFreeSlots,
      });
    }

    const sortColumn =
      query.sort === 'createdAt'
        ? 'g.created_at'
        : query.sort === 'name'
          ? 'g.name'
          : 'g.member_count';
    const sortOrder =
      query.sort === 'freeSlots'
        ? query.order === 'asc'
          ? 'DESC'
          : 'ASC'
        : query.order.toUpperCase();
    builder
      .orderBy(sortColumn, sortOrder as 'ASC' | 'DESC')
      .addOrderBy('g.id', 'ASC');
    builder.skip((query.page - 1) * query.limit).take(query.limit);

    const [groups, total] = await builder.getManyAndCount();
    const groupIds = groups.map((group) => group.id);
    const memberships = groupIds.length
      ? await this.membersRepository.find({
          where: { user_id: user.id, group_id: In(groupIds) },
        })
      : [];
    const pendingRequests = groupIds.length
      ? await this.requestsRepository.find({
          where: {
            user_id: user.id,
            group_id: In(groupIds),
            status: JoinRequestStatus.PENDING,
          },
        })
      : [];

    const memberGroupIds = new Set(
      memberships.map((member) => member.group_id),
    );
    const pendingGroupIds = new Set(
      pendingRequests.map((request) => request.group_id),
    );

    return {
      items: groups.map((group) => {
        const isAssignedPromotor =
          user.role === UserRole.PROMOTOR && group.promotor_id === user.id;
        const isMember = memberGroupIds.has(group.id) || isAssignedPromotor;

        return this.toSummary(
          group,
          group.leader,
          isMember,
          isMember
            ? JoinRequestStatus.ACCEPTED
            : pendingGroupIds.has(group.id)
              ? JoinRequestStatus.PENDING
              : null,
          limits,
        );
      }),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    };
  }

  async requestToJoin(
    user: UsosSessionUser,
    groupId: string,
  ): Promise<JoinRequestResult> {
    this.assertStudent(user);
    const limits = await this.getGroupLimits();
    this.assertGroupFormationOpen(limits);

    try {
      return await this.dataSource.transaction(async (manager) => {
        const group = await this.lockGroup(manager, groupId);
        this.assertUnlocked(group);

        const effectiveMaxMembers = this.getEffectiveMaxMembers(group, limits);
        if (group.member_count >= effectiveMaxMembers) {
          throw new ConflictException(
            `Grupa osiągnęła maksymalną liczbę użytkowników (${effectiveMaxMembers})`,
          );
        }

        const membership = await manager.findOne(GroupMemberEntity, {
          where: { user_id: user.id },
        });
        if (membership) {
          throw new ConflictException('Użytkownik należy już do grupy');
        }

        const pending = await manager.findOne(JoinRequestEntity, {
          where: {
            user_id: user.id,
            group_id: groupId,
            status: JoinRequestStatus.PENDING,
          },
        });
        if (pending) {
          throw new ConflictException(
            'Użytkownik ma już oczekującą prośbę do tej grupy',
          );
        }

        const request = manager.create(JoinRequestEntity, {
          group_id: groupId,
          user_id: user.id,
          status: JoinRequestStatus.PENDING,
        });
        await manager.save(request);

        return {
          request: this.toRequestView(request, {
            id: user.id,
            first_name: user.firstName,
            last_name: user.lastName,
            student_number: user.studentNumber,
            email: user.email,
          }),
          warnings: this.buildRequestWarnings(
            group.member_count,
            limits,
            effectiveMaxMembers,
          ),
        };
      });
    } catch (error) {
      this.rethrowUnique(
        error,
        'Użytkownik ma już oczekującą prośbę do tej grupy',
      );
      throw error;
    }
  }

  async listRequests(
    user: UsosSessionUser,
    groupId: string,
    query: ListJoinRequestsQueryDto,
  ): Promise<Paginated<JoinRequestView>> {
    await this.assertLeader(groupId, user.id);

    const builder = this.requestsRepository
      .createQueryBuilder('request')
      .innerJoinAndSelect('request.user', 'user')
      .where('request.group_id = :groupId', { groupId })
      .orderBy('request.created_at', 'ASC')
      .addOrderBy('request.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    if (query.status !== 'ALL') {
      builder.andWhere('request.status = :status', { status: query.status });
    }

    const [requests, total] = await builder.getManyAndCount();

    return {
      items: requests.map((request) =>
        this.toRequestView(request, request.user),
      ),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    };
  }

  async accept(
    user: UsosSessionUser,
    groupId: string,
    requestId: string,
  ): Promise<JoinRequestResult> {
    await this.assertLeader(groupId, user.id);
    const limits = await this.getGroupLimits();
    this.assertGroupFormationOpen(limits);

    let outcome: AcceptOutcome;
    let effectiveMaxMembers = limits.maxUsers;

    try {
      outcome = await this.dataSource.transaction<AcceptOutcome>(
        async (manager) => {
          const group = await this.lockGroup(manager, groupId);
          await this.assertLeaderMembership(manager, groupId, user.id);
          this.assertUnlocked(group);

          effectiveMaxMembers = this.getEffectiveMaxMembers(group, limits);

          const request = await manager
            .getRepository(JoinRequestEntity)
            .createQueryBuilder('request')
            .setLock('pessimistic_write')
            .where('request.id = :requestId', { requestId })
            .andWhere('request.group_id = :groupId', { groupId })
            .getOne();

          if (!request) {
            throw new NotFoundException('Prośba nie istnieje');
          }

          if (request.status !== JoinRequestStatus.PENDING) {
            throw new ConflictException('Prośba nie jest oczekująca');
          }

          const existingMembership = await manager.findOne(GroupMemberEntity, {
            where: { user_id: request.user_id },
          });

          if (existingMembership) {
            request.status = JoinRequestStatus.CANCELLED;
            request.decided_by = user.id;
            request.decided_at = new Date();
            await manager.save(request);
            return { status: 'conflict', reason: 'USER_IN_GROUP' };
          }

          if (group.member_count >= effectiveMaxMembers) {
            return { status: 'conflict', reason: 'GROUP_FULL' };
          }

          await manager.save(
            manager.create(GroupMemberEntity, {
              group_id: groupId,
              user_id: request.user_id,
              role: GroupMemberRole.MEMBER,
            }),
          );

          group.member_count += 1;
          await manager.save(group);

          request.status = JoinRequestStatus.ACCEPTED;
          request.decided_by = user.id;
          request.decided_at = new Date();
          await manager.save(request);

          await manager.update(
            JoinRequestEntity,
            {
              user_id: request.user_id,
              status: JoinRequestStatus.PENDING,
              id: Not(request.id),
            },
            {
              status: JoinRequestStatus.CANCELLED,
              decided_by: user.id,
              decided_at: new Date(),
            },
          );

          const target = await manager.findOne(UserEntity, {
            where: { id: request.user_id },
          });

          /* istanbul ignore next -- FK cascade keeps the target user present */
          if (!target) {
            throw new NotFoundException('Użytkownik nie istnieje');
          }

          return {
            status: 'ok',
            request,
            target,
            memberCount: group.member_count,
          };
        },
      );
    } catch (error) {
      this.rethrowUnique(error, 'Użytkownik należy już do innej grupy');
      this.rethrowCheckViolation(
        error,
        `Liczba członków grupy przekracza limit (${effectiveMaxMembers})`,
      );
      throw error;
    }

    if (outcome.status === 'conflict') {
      throw new ConflictException(
        outcome.reason === 'GROUP_FULL'
          ? `Grupa osiągnęła maksymalną liczbę użytkowników (${effectiveMaxMembers})`
          : 'Użytkownik należy już do innej grupy',
      );
    }

    return {
      request: this.toRequestView(outcome.request, outcome.target),
      warnings: this.buildRequestWarnings(
        outcome.memberCount,
        limits,
        effectiveMaxMembers,
      ),
    };
  }

  async reject(
    user: UsosSessionUser,
    groupId: string,
    requestId: string,
  ): Promise<JoinRequestResult> {
    const result = await this.dataSource.transaction(async (manager) => {
      const group = await this.lockGroup(manager, groupId);
      await this.assertLeaderMembership(manager, groupId, user.id);
      this.assertUnlocked(group);

      const request = await manager
        .getRepository(JoinRequestEntity)
        .createQueryBuilder('request')
        .setLock('pessimistic_write')
        .where('request.id = :requestId', { requestId })
        .andWhere('request.group_id = :groupId', { groupId })
        .getOne();

      if (!request) {
        throw new NotFoundException('Prośba nie istnieje');
      }

      if (request.status !== JoinRequestStatus.PENDING) {
        throw new ConflictException('Prośba nie jest oczekująca');
      }

      request.status = JoinRequestStatus.REJECTED;
      request.decided_by = user.id;
      request.decided_at = new Date();
      const saved = await manager.save(request);
      const target = await manager.findOne(UserEntity, {
        where: { id: saved.user_id },
      });

      /* istanbul ignore next -- FK cascade keeps the target user present */
      if (!target) {
        throw new NotFoundException('Użytkownik nie istnieje');
      }

      return { request: saved, target };
    });

    return {
      request: this.toRequestView(result.request, result.target),
      warnings: [],
    };
  }

  private assertStudent(user: UsosSessionUser): void {
    if (user.role !== UserRole.STUDENT) {
      throw new ForbiddenException(
        'Tylko studenci mogą tworzyć i dołączać do grup',
      );
    }
  }

  private async assertLeader(groupId: string, userId: string): Promise<GroupEntity> {
    const group = await this.getGroupOrThrow(groupId);
    await this.assertLeaderMembership(this.dataSource.manager, groupId, userId);
    return group;
  }

  private async lockGroup(
    manager: EntityManager,
    groupId: string,
  ): Promise<GroupEntity> {
    const group = await manager
      .getRepository(GroupEntity)
      .createQueryBuilder('g')
      .setLock('pessimistic_write')
      .where('g.id = :groupId', { groupId })
      .getOne();

    if (!group) {
      throw new NotFoundException('Grupa nie istnieje');
    }

    return group;
  }

  private async assertLeaderMembership(
    manager: EntityManager,
    groupId: string,
    userId: string,
  ): Promise<void> {
    const membership = await manager.findOne(GroupMemberEntity, {
      where: {
        group_id: groupId,
        user_id: userId,
        role: GroupMemberRole.LEADER,
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'Tylko lider grupy może wykonać tę operację',
      );
    }
  }

  private assertUnlocked(group: GroupEntity): void {
    if (group.promotor_id) {
      throw new ConflictException(
        'Grupa jest zablokowana po przypisaniu promotora',
      );
    }
  }

  private async getGroupOrThrow(groupId: string): Promise<GroupEntity> {
    const group = await this.groupsRepository.findOne({
      where: { id: groupId },
    });

    if (!group) {
      throw new NotFoundException('Grupa nie istnieje');
    }

    return group;
  }

  private toSummary(
    group: GroupEntity,
    leader: Pick<UserEntity, 'id' | 'first_name' | 'last_name'>,
    isMember: boolean,
    myRequestStatus: JoinRequestStatus | null,
    limits: GroupLimits,
  ): GroupSummary {
    const groupCap = this.getGroupCapValue(group);
    const effectiveMax = this.getEffectiveMaxMembers(group, limits);
    const freeSlots = Math.max(0, effectiveMax - group.member_count);

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      isListed: group.is_listed,
      isLocked: Boolean(group.promotor_id),
      leader: {
        id: leader.id,
        firstName: leader.first_name,
        lastName: leader.last_name,
      },
      memberCount: group.member_count,
      maxMembers: effectiveMax,
      groupMaxMembers: groupCap,
      minMembers: limits.minUsers,
      academicMinMembers: limits.minUsers,
      academicMaxMembers: limits.maxUsers,
      recommendedMembers: RECOMMENDED_MEMBERS,
      freeSlots,
      isFull: group.member_count >= effectiveMax,
      isLarge: group.member_count >= RECOMMENDED_MEMBERS,
      createdAt: group.created_at,
      isMember,
      myRequestStatus,
    } as GroupSummary;
  }

  private toRequestView(
    request: JoinRequestEntity,
    user: Pick<
      UserEntity,
      'id' | 'first_name' | 'last_name' | 'student_number' | 'email'
    >,
  ): JoinRequestView {
    return {
      id: request.id,
      status: request.status,
      createdAt: request.created_at,
      decidedAt: request.decided_at,
      user: {
        id: user.id,
        firstName: user.first_name,
        lastName: user.last_name,
        studentNumber: user.student_number,
        email: user.email,
      },
    };
  }

  private likePattern(value: string): string {
    return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
  }

  private rethrowUnique(error: unknown, message: string): void {
    if (
      error instanceof QueryFailedError &&
      (error as QueryFailedError & { driverError?: { code?: string } })
        .driverError?.code === '23505'
    ) {
      throw new ConflictException(message);
    }
  }

  private rethrowCheckViolation(error: unknown, message: string): void {
    if (
      error instanceof QueryFailedError &&
      (error as QueryFailedError & { driverError?: { code?: string } })
        .driverError?.code === '23514'
    ) {
      throw new BadRequestException(message);
    }
  }
}
