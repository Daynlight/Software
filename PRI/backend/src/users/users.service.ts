import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { StudentType, UserRole } from '../database/tables/users/users.types';
import { UserEntity } from '../database/tables/users/users.entity';

export interface UsosUserData {
  usosId: number;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string | null;
  role: UserRole;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  findById(id: string): Promise<UserEntity | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByUsosId(usosId: number): Promise<UserEntity | null> {
    return this.usersRepository.findOne({ where: { usos_id: usosId } });
  }

  async upsertFromUsos(data: UsosUserData): Promise<UserEntity> {
    const existing = await this.findByUsosId(data.usosId);

    if (existing) {
      existing.first_name = data.firstName;
      existing.last_name = data.lastName;
      existing.student_number = data.studentNumber;
      existing.email = data.email;
      if (existing.role !== UserRole.PROMOTOR) {
        existing.role = data.role;
      }
      return this.usersRepository.save(existing);
    }

    const user = this.usersRepository.create({
      usos_id: data.usosId,
      first_name: data.firstName,
      last_name: data.lastName,
      student_number: data.studentNumber,
      email: data.email,
      role: data.role,
    });

    return this.usersRepository.save(user);
  }

  findByRole(role: UserRole): Promise<UserEntity[]> {
    return this.usersRepository.find({
      where: { role },
      order: { last_name: 'ASC', first_name: 'ASC' },
    });
  }

  async findPromotors(search?: string): Promise<UserEntity[]> {
    const qb = this.usersRepository
      .createQueryBuilder('user')
      .where('user.role = :role', { role: UserRole.PROMOTOR })
      .andWhere(
        'user.max_projects > (SELECT COUNT(*) FROM groups project WHERE project.promotor_id = user.id)',
      )
      .orderBy('user.last_name', 'ASC')
      .addOrderBy('user.first_name', 'ASC');

    if (search?.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        "(LOWER(user.first_name) LIKE :term OR LOWER(user.last_name) LIKE :term OR LOWER(COALESCE(user.email, '')) LIKE :term)",
        { term },
      );
    }

    return qb.getMany();
  }

  async updateMaxProjects(
    userId: string,
    maxProjects: number,
  ): Promise<UserEntity | null> {
    const user = await this.findById(userId);
    if (!user) {
      return null;
    }

    user.max_projects = maxProjects;
    return this.usersRepository.save(user);
  }

  async setStudentTypeIfUnset(
    userId: string,
    studentType: StudentType,
  ): Promise<boolean> {
    const result = await this.usersRepository.update(
      {
        id: userId,
        role: UserRole.STUDENT,
        student_type: IsNull(),
      },
      { student_type: studentType },
    );

    return result.affected === 1;
  }

  async searchForAdmin(query: AdminUserSearchQuery): Promise<AdminUserPage> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.usersRepository.createQueryBuilder('user');

    if (query.search?.trim()) {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        "(LOWER(user.first_name) LIKE :term OR LOWER(user.last_name) LIKE :term OR LOWER(COALESCE(user.email, '')) LIKE :term OR LOWER(COALESCE(user.student_number, '')) LIKE :term OR CAST(user.usos_id AS TEXT) LIKE :term)",
        { term },
      );
    }

    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }

    const [users, total] = await qb
      .orderBy('user.last_name', 'ASC')
      .addOrderBy('user.first_name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: users.map(toAdminUser),
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  async setPromotor(id: string, enabled: boolean): Promise<AdminUserView> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('User not found');

    if (enabled && user.role !== UserRole.PROMOTOR) {
      user.previous_role = user.role;
      user.role = UserRole.PROMOTOR;
      await this.usersRepository.save(user);
    } else if (!enabled && user.role === UserRole.PROMOTOR) {
      user.role =
        user.previous_role && user.previous_role !== UserRole.PROMOTOR
          ? user.previous_role
          : user.student_number
            ? UserRole.STUDENT
            : UserRole.OTHER;
      user.previous_role = null;
      await this.usersRepository.save(user);
    }

    return toAdminUser(user);
  }

  async setPromotorForMany(
    ids: string[],
    enabled: boolean,
  ): Promise<AdminUserView[]> {
    const uniqueIds = [...new Set(ids)];

    return this.usersRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(UserEntity);
      const users = await repo.find({ where: { id: In(uniqueIds) } });

      if (users.length !== uniqueIds.length) {
        throw new NotFoundException('One or more users were not found');
      }

      for (const user of users) {
        if (enabled && user.role !== UserRole.PROMOTOR) {
          user.previous_role = user.role;
          user.role = UserRole.PROMOTOR;
        } else if (!enabled && user.role === UserRole.PROMOTOR) {
          user.role =
            user.previous_role && user.previous_role !== UserRole.PROMOTOR
              ? user.previous_role
              : user.student_number
                ? UserRole.STUDENT
                : UserRole.OTHER;
          user.previous_role = null;
        }
      }

      await repo.save(users);

      return users.map(toAdminUser);
    });
  }
}

export interface AdminUserSearchQuery {
  search?: string;
  role?: UserRole;
  page?: number;
  limit?: number;
}

export interface AdminUserView {
  id: string;
  usosId: number;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string | null;
  role: UserRole;
  previousRole: UserRole | null;
}

export interface AdminUserPage {
  items: AdminUserView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function toAdminUser(user: UserEntity): AdminUserView {
  return {
    id: user.id,
    usosId: user.usos_id,
    firstName: user.first_name,
    lastName: user.last_name,
    studentNumber: user.student_number,
    email: user.email,
    role: user.role,
    previousRole: user.previous_role,
  };
}
