import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';

import { GroupMemberRole } from './groups_members.types';

import { GroupEntity } from '../groups/groups.entity';
import { UserEntity } from '../users/users.entity';


@Entity('group_members')
@Unique('UQ_group_members_user', ['user_id'])
@Unique('UQ_group_members_group_user', ['group_id', 'user_id'])
@Index('UQ_group_members_leader', ['group_id'], {
  unique: true,
  where: `"role" = 'LEADER'`,
})
export class GroupMemberEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  group_id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'enum', enum: GroupMemberRole })
  role: GroupMemberRole;

  @CreateDateColumn({ type: 'timestamptz' })
  joined_at: Date;

  @ManyToOne(() => GroupEntity, (group) => group.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'group_id' })
  group: GroupEntity;

  @ManyToOne(() => UserEntity, (user) => user.memberships, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;
}
