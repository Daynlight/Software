import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicYearEntity } from '../database/tables/academic_year/academic_year.entity';

export interface CreateAcademicYearInput {
  year: string;
  min_users_in_group: number;
  max_users_in_group: number;
  group_creation_starts_at: Date | string;
  project_starts_at: Date | string;
  defense_registration_starts_at: Date | string;
  defense_starts_at: Date | string;
  ends_at?: Date | string | null;
  is_active?: boolean;
}

export interface UpdateAcademicYearInput {
  min_users_in_group?: number;
  max_users_in_group?: number;
  group_creation_starts_at?: Date | string;
  project_starts_at?: Date | string;
  defense_registration_starts_at?: Date | string;
  defense_starts_at?: Date | string;
  ends_at?: Date | string | null;
  is_active?: boolean;
}

@Injectable()
export class AcademicYearService {
  constructor(
    @InjectRepository(AcademicYearEntity)
    private readonly academicYearRepository: Repository<AcademicYearEntity>,
  ) {}

  async create(input: CreateAcademicYearInput): Promise<AcademicYearEntity> {
    const existing = await this.academicYearRepository.findOne({
      where: { year: input.year },
    });

    if (existing) {
      throw new ConflictException(
        `Academic year '${input.year}' already exists.`,
      );
    }

    const groupCreationStartsAt = new Date(input.group_creation_starts_at);
    const projectStartsAt = new Date(input.project_starts_at);
    const defenseRegistrationStartsAt = new Date(
      input.defense_registration_starts_at,
    );
    const defenseStartsAt = new Date(input.defense_starts_at);
    const endsAt =
      input.ends_at !== undefined && input.ends_at !== null
        ? new Date(input.ends_at)
        : null;

    this.validate({
      minUsers: input.min_users_in_group,
      maxUsers: input.max_users_in_group,
      groupCreationStartsAt,
      projectStartsAt,
      defenseRegistrationStartsAt,
      defenseStartsAt,
      endsAt,
    });

    return this.academicYearRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(AcademicYearEntity);

      if (input.is_active) {
        await repo
          .createQueryBuilder()
          .update(AcademicYearEntity)
          .set({ is_active: false })
          .where('is_active = :active', { active: true })
          .execute();
      }

      const entity = repo.create({
        year: input.year,
        min_users_in_group: input.min_users_in_group,
        max_users_in_group: input.max_users_in_group,
        group_creation_starts_at: groupCreationStartsAt,
        project_starts_at: projectStartsAt,
        defense_registration_starts_at: defenseRegistrationStartsAt,
        defense_starts_at: defenseStartsAt,
        ends_at: endsAt,
        is_active: input.is_active ?? false,
      });

      return repo.save(entity);
    });
  }

  async update(
    year: string,
    input: UpdateAcademicYearInput,
  ): Promise<AcademicYearEntity> {
    const current = await this.get(year);

    const minUsers = input.min_users_in_group ?? current.min_users_in_group;
    const maxUsers = input.max_users_in_group ?? current.max_users_in_group;
    const groupCreationStartsAt =
      input.group_creation_starts_at !== undefined
        ? new Date(input.group_creation_starts_at)
        : current.group_creation_starts_at;
    const projectStartsAt =
      input.project_starts_at !== undefined
        ? new Date(input.project_starts_at)
        : current.project_starts_at;
    const defenseRegistrationStartsAt =
      input.defense_registration_starts_at !== undefined
        ? new Date(input.defense_registration_starts_at)
        : current.defense_registration_starts_at;
    const defenseStartsAt =
      input.defense_starts_at !== undefined
        ? new Date(input.defense_starts_at)
        : current.defense_starts_at;
    const endsAt =
      input.ends_at !== undefined
        ? input.ends_at === null
          ? null
          : new Date(input.ends_at)
        : current.ends_at;
    const isActive = input.is_active ?? current.is_active;

    this.validate({
      minUsers,
      maxUsers,
      groupCreationStartsAt,
      projectStartsAt,
      defenseRegistrationStartsAt,
      defenseStartsAt,
      endsAt,
    });

    return this.academicYearRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(AcademicYearEntity);

      if (input.is_active === true) {
        await repo
          .createQueryBuilder()
          .update(AcademicYearEntity)
          .set({ is_active: false })
          .where('is_active = :active AND year != :year', {
            active: true,
            year,
          })
          .execute();
      }

      repo.merge(current, {
        min_users_in_group: minUsers,
        max_users_in_group: maxUsers,
        group_creation_starts_at: groupCreationStartsAt,
        project_starts_at: projectStartsAt,
        defense_registration_starts_at: defenseRegistrationStartsAt,
        defense_starts_at: defenseStartsAt,
        ends_at: endsAt,
        is_active: isActive,
      });

      return repo.save(current);
    });
  }

  async get(year: string): Promise<AcademicYearEntity> {
    const academicYear = await this.academicYearRepository.findOne({
      where: { year },
    });

    if (!academicYear) {
      throw new NotFoundException(`Academic year '${year}' not found.`);
    }

    return academicYear;
  }

  private validate(params: {
    minUsers: number;
    maxUsers: number;
    groupCreationStartsAt: Date;
    projectStartsAt: Date;
    defenseRegistrationStartsAt: Date;
    defenseStartsAt: Date;
    endsAt: Date | null;
  }): void {
    if (params.minUsers < 1) {
      throw new BadRequestException('min_users_in_group must be at least 1.');
    }

    if (params.maxUsers < params.minUsers) {
      throw new BadRequestException(
        'max_users_in_group cannot be less than min_users_in_group.',
      );
    }

    const dates = [
      params.groupCreationStartsAt,
      params.projectStartsAt,
      params.defenseRegistrationStartsAt,
      params.defenseStartsAt,
      ...(params.endsAt ? [params.endsAt] : []),
    ];

    if (dates.some((d) => Number.isNaN(d.getTime()))) {
      throw new BadRequestException('One or more dates are invalid.');
    }

    if (!(
      params.groupCreationStartsAt <= params.projectStartsAt &&
      params.projectStartsAt <= params.defenseRegistrationStartsAt &&
      params.defenseRegistrationStartsAt <= params.defenseStartsAt &&
      (!params.endsAt || params.defenseStartsAt <= params.endsAt)
    )) {
      throw new BadRequestException(
        'Stage transition dates must be in chronological order.',
      );
    }
  }
}
