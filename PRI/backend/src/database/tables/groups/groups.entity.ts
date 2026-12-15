import { Check, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

import { UserEntity } from '../users/users.entity';
import { GroupMemberEntity } from '../groups_members/groups_members.entity';
import { JoinRequestEntity } from '../join_requests/join_requests.entity';

@Entity('groups')
@Check('"member_count" >= 1')
@Check('"promotor_id" IS NULL OR "promotor_id" <> "leader_id"')
@Check('"max_members" IS NULL OR ("max_members" >= 1 AND "max_members" >= "member_count")')
export class GroupEntity {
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

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'leader_id' })
  leader: UserEntity;

  @OneToMany(() => GroupMemberEntity, (member) => member.group)
  members: GroupMemberEntity[];

  @OneToMany(() => JoinRequestEntity, (request) => request.group)
  join_requests: JoinRequestEntity[];
}
