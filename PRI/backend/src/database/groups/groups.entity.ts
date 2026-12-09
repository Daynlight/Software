import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GroupMember } from '../groups_members/groups_members.entity';
import { JoinRequest } from '../join_requests/join-requests.entity';
import { User } from '../users/users.entity';

@Entity('groups')
@Check('"member_count" >= 1')
@Check('"promotor_id" IS NULL OR "promotor_id" <> "leader_id"')
@Check(
  '"max_members" IS NULL OR ("max_members" >= 1 AND "max_members" >= "member_count")',
)
export class Group {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'boolean', default: true })
  is_listed: boolean;

  @Column({ type: 'uuid' })
  leader_id: string;

  @Column({ type: 'uuid', nullable: true })
  promotor_id: string | null;

  @Column({ type: 'smallint', default: 1 })
  member_count: number;

  @Column({ type: 'smallint', nullable: true })
  max_members: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'leader_id' })
  leader: User;

  @OneToMany(() => GroupMember, (member) => member.group)
  members: GroupMember[];

  @OneToMany(() => JoinRequest, (request) => request.group)
  join_requests: JoinRequest[];
}
