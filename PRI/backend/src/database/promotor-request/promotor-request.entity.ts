import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Group } from '../groups/groups.entity';
import { User } from '../users/users.entity';

export enum PromotorRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED_BY_PROMOTOR = 'ACCEPTED_BY_PROMOTOR',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

@Entity('promotor_requests')
@Index('IDX_promotor_requests_group_id', ['group_id'])
@Index('IDX_promotor_requests_promotor_id', ['promotor_id'])
@Index('IDX_promotor_requests_status', ['status'])
@Index(
  'UQ_promotor_requests_group_promotor_active',
  ['group_id', 'promotor_id'],
  {
    unique: true,
    where: `"status" IN ('PENDING', 'ACCEPTED_BY_PROMOTOR')`,
  },
)
export class PromotorRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  group_id: string;

  @ManyToOne(() => Group, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'group_id' })
  group: Group;

  @Column({ type: 'uuid' })
  promotor_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'promotor_id' })
  promotor: User;

  @Column({ type: 'uuid', nullable: true })
  created_by_id: string | null;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User | null;

  @Column({
    type: 'enum',
    enum: PromotorRequestStatus,
    enumName: 'promotor_requests_status_enum',
    default: PromotorRequestStatus.PENDING,
  })
  status: PromotorRequestStatus;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  promotor_responded_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  group_responded_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
