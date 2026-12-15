import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

import { PromotorRequestStatus } from './promotor_request.types';

import { GroupEntity } from '../groups/groups.entity';
import { UserEntity } from '../users/users.entity';

@Entity('promotor_requests')
@Index('IDX_promotor_requests_group_id', ['group_id'])
@Index('IDX_promotor_requests_promotor_id', ['promotor_id'])
@Index('IDX_promotor_requests_status', ['status'])
@Index('UQ_promotor_requests_group_promotor_pending', ['group_id', 'promotor_id'], { unique: true, where: `"status" = 'PENDING'` })
export class PromotorRequestEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  group_id: string;

  @ManyToOne(() => GroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'group_id' })
  group: GroupEntity;

  @Column({ type: 'uuid' })
  promotor_id: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'promotor_id' })
  promotor: UserEntity;

  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: UserEntity | null;

  @Column({ type: 'enum', enum: PromotorRequestStatus, enumName: 'promotor_requests_status_enum', default: PromotorRequestStatus.PENDING })
  status: PromotorRequestStatus;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

