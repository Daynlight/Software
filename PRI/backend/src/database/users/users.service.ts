import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { StudentType, User, UserRole } from './users.entity';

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
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByUsosId(usosId: number): Promise<User | null> {
    return this.usersRepository.findOne({ where: { usos_id: usosId } });
  }

  async upsertFromUsos(data: UsosUserData): Promise<User> {
    const existing = await this.findByUsosId(data.usosId);

    if (existing) {
      existing.first_name = data.firstName;
      existing.last_name = data.lastName;
      existing.student_number = data.studentNumber;
      existing.email = data.email;
      existing.role = data.role;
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

  findByRole(role: UserRole): Promise<User[]> {
    return this.usersRepository.find({
      where: { role },
      order: { last_name: 'ASC', first_name: 'ASC' },
    });
  }

  async findPromotors(search?: string): Promise<User[]> {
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
  ): Promise<User | null> {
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
}
