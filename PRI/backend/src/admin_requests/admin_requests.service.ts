import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsosSessionUser } from '../auth/usos/auth.types';
import {
  AdminRequest,
  AdminRequestStatus,
} from '../database/admin/requests.entity';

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
    @InjectRepository(AdminRequest)
    private readonly adminRequestRepository: Repository<AdminRequest>,
  ) {}

  async create(
    user: UsosSessionUser,
    input: CreateAdminRequestInput,
  ): Promise<AdminRequest> {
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

  async listForUser(user: UsosSessionUser): Promise<AdminRequest[]> {
    return this.adminRequestRepository.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
  }

  async listAll(query: ListAdminRequestsQuery = {}): Promise<AdminRequest[]> {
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
  ): Promise<AdminRequest> {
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
  ): Promise<AdminRequest> {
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
  ): Promise<AdminRequest> {
    return this.adminRequestRepository.manager.transaction(async (manager) => {
      const repo = manager.getRepository(AdminRequest);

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
