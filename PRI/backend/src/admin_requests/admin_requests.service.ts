import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { AdminRequestEntity } from '../database/tables/admin_requests/admin_requests.entity';
import { AdminRequestStatus } from '../database/tables/admin_requests/admin_requests.types';

export class CreateAdminRequestInput {
  @ApiProperty({ example: 'Prośba o zmianę limitu członków grupy' })
  text: string;
}

export class ListAdminRequestsQuery {
  @ApiPropertyOptional({ enum: AdminRequestStatus })
  status?: AdminRequestStatus;

  @ApiPropertyOptional({ example: 50 })
  limit?: number;

  @ApiPropertyOptional({ example: 0 })
  offset?: number;
}

export class ReviewAdminRequestInput {
  @ApiPropertyOptional({ example: 'Zaakceptowano przez administrację' })
  adminNote?: string;
}

@Injectable()
export class AdminRequestsService {
  constructor(
    @InjectRepository(AdminRequestEntity)
    private readonly adminRequestRepository: Repository<AdminRequestEntity>,
  ) {}

  async create(
    user: UsosSessionUser,
    input: CreateAdminRequestInput,
  ): Promise<AdminRequestEntity> {
    const text = input.text?.trim();
    if (!text) {
      throw new BadRequestException('Request text is required.');
    }

    const entity = this.adminRequestRepository.create({
      userId: user.id,
      text,
      status: AdminRequestStatus.PENDING,
    });

    return this.adminRequestRepository.save(entity);
  }

  async listForUser(user: UsosSessionUser): Promise<AdminRequestEntity[]> {
    return this.adminRequestRepository.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
  }

  async listAll(query: ListAdminRequestsQuery = {}): Promise<AdminRequestEntity[]> {
    const where = query.status ? { status: query.status } : {};
    const take =
      query.limit !== undefined
        ? Math.min(Math.max(Number(query.limit), 1), 100)
        : 50;
    const skip =
      query.offset !== undefined ? Math.max(Number(query.offset), 0) : 0;

    return this.adminRequestRepository.find({
      where,
      order: { createdAt: 'DESC' },
      take,
      skip,
    });
  }

  async accept(
    requestId: string,
    input?: ReviewAdminRequestInput,
    reviewedById?: string | null,
  ): Promise<AdminRequestEntity> {
    return this.review(
      requestId,
      AdminRequestStatus.APPROVED,
      input?.adminNote,
      reviewedById,
    );
  }

  async reject(
    requestId: string,
    input?: ReviewAdminRequestInput,
    reviewedById?: string | null,
  ): Promise<AdminRequestEntity> {
    return this.review(
      requestId,
      AdminRequestStatus.REJECTED,
      input?.adminNote,
      reviewedById,
    );
  }

  private async review(
    requestId: string,
    nextStatus: AdminRequestStatus.APPROVED | AdminRequestStatus.REJECTED,
    adminNote?: string,
    reviewedById?: string | null,
  ): Promise<AdminRequestEntity> {
    return this.adminRequestRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(AdminRequestEntity);

      const request = await repo.findOne({
        where: { id: requestId },
      });

      if (!request) {
        throw new NotFoundException(`Admin request '${requestId}' not found.`);
      }

      if (request.status !== AdminRequestStatus.PENDING) {
        throw new ConflictException(
          `Admin request '${requestId}' has already been reviewed (${request.status}).`,
        );
      }

      request.status = nextStatus;
      request.reviewedAt = new Date();
      if (reviewedById !== undefined) {
        request.reviewedById = reviewedById;
      }
      if (adminNote !== undefined) {
        request.adminNote = adminNote.trim() || null;
      }

      return repo.save(request);
    });
  }
}
